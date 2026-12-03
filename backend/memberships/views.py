from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from gyms.models import GymMembership
from gyms.pagination import StandardPagination
from gyms.tenancy import TenantModelViewSet
from gyms.timeutils import gym_today

from .models import MemberSubscription, MembershipPlan
from .serializers import MembershipPlanSerializer, SubscriptionSerializer

Role = GymMembership.Role


class MembershipPlanViewSet(TenantModelViewSet):
    queryset = MembershipPlan.objects.all()
    serializer_class = MembershipPlanSerializer
    read_roles = (Role.OWNER, Role.RECEPTIONIST)
    write_roles = (Role.OWNER,)
    http_method_names = ["get", "post", "patch", "head", "options"]

class SubscriptionViewSet(TenantModelViewSet):
    queryset = MemberSubscription.objects.select_related("member", "plan")
    serializer_class = SubscriptionSerializer
    pagination_class = StandardPagination
    read_roles = (Role.OWNER, Role.RECEPTIONIST)
    write_roles = (Role.OWNER, Role.RECEPTIONIST)
    # Created and cancelled, never edited or deleted.
    http_method_names = ["get", "post", "head", "options"]

    def get_queryset(self):
        queryset = super().get_queryset()  # already limited to request.gym
        params = self.request.query_params

        member = params.get("member")
        if member and member.isdigit():
            queryset = queryset.filter(member_id=member)

        wanted = params.get("status")
        if wanted:
            today = gym_today(self.request.gym)
            live = queryset.filter(is_cancelled=False)
            if wanted == "cancelled":
                queryset = queryset.filter(is_cancelled=True)
            elif wanted == "active":
                queryset = live.filter(start_date__lte=today, end_date__gte=today)
            elif wanted == "upcoming":
                queryset = live.filter(start_date__gt=today)
            elif wanted == "expired":
                queryset = live.filter(end_date__lt=today)
        return queryset

    def perform_create(self, serializer):
        serializer.save(gym=self.request.gym, created_by=self.request.user)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        if request.membership.role != Role.OWNER:
            raise PermissionDenied("Only the gym owner can cancel a subscription.")
        subscription = self.get_object()  # other gyms' records are 404 here
        if subscription.is_cancelled:
            return Response(
                {"detail": "This subscription is already cancelled."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        subscription.is_cancelled = True
        subscription.save(update_fields=["is_cancelled"])
        return Response(self.get_serializer(subscription).data)