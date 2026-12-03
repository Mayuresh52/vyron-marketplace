
from django.db import transaction
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.filters import SearchFilter
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response

from gyms.models import GymMembership
from gyms.tenancy import TenantModelViewSet
from memberships.serializers import SubscriptionSerializer
from payments.serializers import PaymentSerializer

from .models import Member
from .registration import MemberRegistrationSerializer
from .serializers import MemberSerializer

Role = GymMembership.Role


class MemberPagination(PageNumberPagination):
    page_size = 25
    page_size_query_param = "page_size"
    max_page_size = 100


class MemberViewSet(TenantModelViewSet):
    queryset = Member.objects.all()
    serializer_class = MemberSerializer
    pagination_class = MemberPagination
    filter_backends = [SearchFilter]
    search_fields = ["full_name", "phone", "email"]

    # Trainers can view members but cannot modify them.
    read_roles = (Role.OWNER, Role.RECEPTIONIST, Role.TRAINER)
    write_roles = (Role.OWNER, Role.RECEPTIONIST)

    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        queryset = super().get_queryset()

        # NEW: a trainer sees only members currently assigned to him.
        if self.request.membership.role == Role.TRAINER:
            queryset = queryset.filter(
                trainer_assignments__trainer=self.request.membership,
                trainer_assignments__is_active=True,
            )

        
        is_active = self.request.query_params.get("is_active")

        if is_active in ("true", "false"):
            queryset = queryset.filter(is_active=(is_active == "true"))

        return queryset

    def perform_create(self, serializer):
        serializer.save(gym=self.request.gym, created_by=self.request.user)

    @action(detail=False, methods=["post"], url_path="register")
    def register(self, request):
        """Front-desk flow: member + subscription + optional payment, atomically."""
        context = self.get_serializer_context()

        serializer = MemberRegistrationSerializer(
            data=request.data,
            context=context,
        )
        serializer.is_valid(raise_exception=True)
        result = serializer.save()

        payment = result["payment"]

        return Response(
            {
                "member": MemberSerializer(
                    result["member"],
                    context=context,
                ).data,
                "subscription": SubscriptionSerializer(
                    result["subscription"],
                    context=context,
                ).data,
                "payment": (
                    PaymentSerializer(payment, context=context).data
                    if payment else None
                ),
            },
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"])
    def renew(self, request, pk=None):
        """Sell a new plan to an existing member, with an optional payment."""
        member = self.get_object()
        data = request.data

        if not isinstance(data, dict):
            raise ValidationError("Send a JSON object.")

        payment_data = data.get("payment")

        if payment_data is not None and not isinstance(payment_data, dict):
            raise ValidationError({"payment": "Must be an object."})

        context = self.get_serializer_context()

        with transaction.atomic():
            subscription_input = {
                "member": member.id,
                "plan": data.get("plan"),
            }

            if data.get("start_date"):
                subscription_input["start_date"] = data["start_date"]

            sub_serializer = SubscriptionSerializer(
                data=subscription_input,
                context=context,
            )
            sub_serializer.is_valid(raise_exception=True)

            subscription = sub_serializer.save(
                gym=request.gym,
                created_by=request.user,
            )

            payment = None

            if payment_data:
                pay_serializer = PaymentSerializer(
                    data={
                        **payment_data,
                        "member": member.id,
                        "subscription": subscription.id,
                    },
                    context=context,
                )
                pay_serializer.is_valid(raise_exception=True)

                payment = pay_serializer.save(
                    gym=request.gym,
                    received_by=request.user,
                )

        return Response(
            {
                "subscription": SubscriptionSerializer(
                    subscription,
                    context=context,
                ).data,
                "payment": (
                    PaymentSerializer(payment, context=context).data
                    if payment else None
                ),
            },
            status=status.HTTP_201_CREATED,
        )
