from decimal import Decimal

from django.db.models import Count, Sum
from django.db.models.functions import TruncDay, TruncMonth, TruncWeek
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from gyms.models import GymMembership
from gyms.params import date_param
from gyms.tenancy import HasGymAccess
from gyms.timeutils import gym_today
from payments.models import Payment

Role = GymMembership.Role

TRUNC = {"day": TruncDay, "week": TruncWeek, "month": TruncMonth}
MAX_DAYS = 3660  # about 10 years


class RevenueReportView(APIView):
    """Money received, excluding voided payments. Owner only."""

    permission_classes = [HasGymAccess]
    read_roles = (Role.OWNER,)

    def get(self, request):
        today = gym_today(request.gym)
        date_from = date_param(request, "date_from") or today.replace(day=1)
        date_to = date_param(request, "date_to") or today
        if date_from > date_to:
            raise ValidationError({"date_from": "Must not be after date_to."})
        if (date_to - date_from).days > MAX_DAYS:
            raise ValidationError("Choose a range of 10 years or less.")

        group = request.query_params.get("group", "day")
        if group not in TRUNC:
            raise ValidationError({"group": "Use day, week or month."})

        # Void payments are never revenue.
        payments = Payment.objects.filter(
            gym=request.gym,
            is_void=False,
            paid_on__gte=date_from,
            paid_on__lte=date_to,
        )

        totals = payments.aggregate(total=Sum("amount"), count=Count("id"))

        by_period = (
            payments.annotate(period=TRUNC[group]("paid_on"))
            .values("period")
            .annotate(total=Sum("amount"), count=Count("id"))
            .order_by("period")
        )
        by_method = (
            payments.values("method")
            .annotate(total=Sum("amount"), count=Count("id"))
            .order_by("method")
        )

        return Response(
            {
                "date_from": date_from.isoformat(),
                "date_to": date_to.isoformat(),
                "group": group,
                "total": totals["total"] or Decimal("0.00"),
                "count": totals["count"],
                "by_period": [
                    {"period": str(r["period"])[:10], "total": r["total"], "count": r["count"]}
                    for r in by_period
                ],
                "by_method": [
                    {"method": r["method"], "total": r["total"], "count": r["count"]}
                    for r in by_method
                ],
            }
        )