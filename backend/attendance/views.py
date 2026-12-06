from django.db import transaction
from rest_framework import status
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from gyms.models import GymMembership
from gyms.pagination import StandardPagination
from gyms.params import date_param
from gyms.tenancy import TenantModelViewSet
from loyalty.services import award_checkin_cp, reverse_checkin_cp

from .models import Attendance
from .serializers import AttendanceSerializer
from .services import check_in

Role = GymMembership.Role


class AttendanceViewSet(TenantModelViewSet):
    queryset = Attendance.objects.select_related("member")
    serializer_class = AttendanceSerializer
    pagination_class = StandardPagination
    read_roles = (Role.OWNER, Role.RECEPTIONIST)
    write_roles = (Role.OWNER, Role.RECEPTIONIST)
    # Check in (POST) and, for the owner only, remove a mistaken one (DELETE).
    http_method_names = ["get", "post", "delete", "head", "options"]

    def get_queryset(self):
        queryset = super().get_queryset()  # already limited to request.gym
        member = self.request.query_params.get("member")
        if member and member.isdigit():
            queryset = queryset.filter(member_id=member)

        exact = date_param(self.request, "date")
        date_from = date_param(self.request, "date_from")
        date_to = date_param(self.request, "date_to")
        if exact:
            queryset = queryset.filter(date=exact)
        if date_from:
            queryset = queryset.filter(date__gte=date_from)
        if date_to:
            queryset = queryset.filter(date__lte=date_to)
        return queryset

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)  # member must be in THIS gym
        member = serializer.validated_data["member"]
        # The visit and its CP are saved together, or not at all.
        with transaction.atomic():
            attendance, subscription, today = check_in(
                gym=request.gym,
                member=member,
                user=request.user,
                override=serializer.validated_data["override"],
            )
            loyalty = award_checkin_cp(
                gym=request.gym, member=member, attendance=attendance, today=today
            )
        data = self.get_serializer(attendance).data
        data["membership"] = (
            {
                "plan_name": subscription.plan_name,
                "end_date": subscription.end_date,
                "days_left": (subscription.end_date - today).days,
            }
            if subscription
            else None
        )
        data["loyalty"] = loyalty
        return Response(data, status=status.HTTP_201_CREATED)

    def destroy(self, request, *args, **kwargs):
        if request.membership.role != Role.OWNER:
            raise PermissionDenied("Only the gym owner can remove a check-in.")
        return super().destroy(request, *args, **kwargs)  # other gyms' rows: 404

    def perform_destroy(self, instance):
        with transaction.atomic():
            reverse_checkin_cp(instance)  # take the CP back before the row goes
            instance.delete()