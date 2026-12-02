from rest_framework import status
from rest_framework.decorators import action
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
    read_roles = (Role.OWNER, Role.RECEPTIONIST)
    write_roles = (Role.OWNER, Role.RECEPTIONIST)
    # No PUT and no DELETE: edit with PATCH, deactivate with is_active=false.
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        queryset = super().get_queryset()  # already filtered to request.gym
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
        serializer = MemberRegistrationSerializer(data=request.data, context=context)
        serializer.is_valid(raise_exception=True)
        result = serializer.save()

        payment = result["payment"]
        return Response(
            {
                "member": MemberSerializer(result["member"], context=context).data,
                "subscription": SubscriptionSerializer(
                    result["subscription"], context=context
                ).data,
                "payment": (
                    PaymentSerializer(payment, context=context).data if payment else None
                ),
            },
            status=status.HTTP_201_CREATED,
        )