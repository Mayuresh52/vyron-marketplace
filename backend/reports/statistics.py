from collections import defaultdict
from datetime import datetime, time, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.core.exceptions import ObjectDoesNotExist
from django.db.models import Count, Sum
from django.db.models.functions import ExtractHour
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from attendance.models import Attendance
from gyms.models import GymMembership
from gyms.params import date_param
from gyms.tenancy import HasGymAccess
from gyms.timeutils import gym_today
from members.models import Member
from memberships.models import MemberSubscription
from payments.models import Payment

Role = GymMembership.Role

GROUPS = ("day", "week", "month")
MAX_DAYS = 3660  # about 10 years


def _period_key(day, group):
    """The first day of the week or month that `day` falls in (Monday weeks)."""
    if group == "week":
        return day - timedelta(days=day.weekday())
    if group == "month":
        return day.replace(day=1)
    return day


class StatisticsView(APIView):
    """History and growth numbers for the Statistics page. Owner only.

    Query: date_from, date_to (default: last 30 days), group = day | week | month.

    renewal.ended    = plans whose last day fell in the range and is already over
    renewal.renewed  = of those, plans after which the member bought another plan
                       (at any time, up to today). Churned = ended - renewed.
    plans.renewals   = plans that started in the range and are not the member's first
    Cancelled plans and voided payments never count.
    """

    permission_classes = [HasGymAccess]
    read_roles = (Role.OWNER,)

    def get(self, request):
        gym = request.gym
        today = gym_today(gym)
        date_from = date_param(request, "date_from") or today - timedelta(days=29)
        date_to = date_param(request, "date_to") or today
        if date_from > date_to:
            raise ValidationError({"date_from": "Must not be after date_to."})
        if (date_to - date_from).days > MAX_DAYS:
            raise ValidationError("Choose a range of 10 years or less.")
        group = request.query_params.get("group", "day")
        if group not in GROUPS:
            raise ValidationError({"group": "Use day, week or month."})

        try:
            tz = ZoneInfo(gym.settings.timezone)
        except (ObjectDoesNotExist, ZoneInfoNotFoundError):
            tz = ZoneInfo("UTC")
        start = datetime.combine(date_from, time.min, tzinfo=tz)
        end = datetime.combine(date_to + timedelta(days=1), time.min, tzinfo=tz)

        series = defaultdict(
            lambda: {"new_members": 0, "first_purchases": 0, "renewals": 0}
        )

        # New members, counted on the gym's own calendar days.
        new_members = 0
        joined = Member.objects.filter(
            gym=gym, created_at__gte=start, created_at__lt=end
        ).values_list("created_at", flat=True)
        for created in joined:
            day = created.astimezone(tz).date()
            series[_period_key(day, group)]["new_members"] += 1
            new_members += 1
        members_at_start = Member.objects.filter(gym=gym, created_at__lt=start).count()

        # Plans sold (first purchase or renewal) and how many ended plans were renewed.
        plans_by_member = defaultdict(list)
        for member_id, plan_start, plan_end in (
            MemberSubscription.objects.filter(gym=gym, is_cancelled=False)
            .order_by("member_id", "start_date", "id")
            .values_list("member_id", "start_date", "end_date")
        ):
            plans_by_member[member_id].append((plan_start, plan_end))

        first_purchases = renewals = ended = renewed = 0
        for plans in plans_by_member.values():
            for i, (plan_start, plan_end) in enumerate(plans):
                if date_from <= plan_start <= date_to:
                    key = _period_key(plan_start, group)
                    if i == 0:
                        first_purchases += 1
                        series[key]["first_purchases"] += 1
                    else:
                        renewals += 1
                        series[key]["renewals"] += 1
                if date_from <= plan_end <= date_to and plan_end < today:
                    ended += 1
                    if i < len(plans) - 1:  # a later plan exists
                        renewed += 1
        rate = round(renewed * 100 / ended, 1) if ended else None

        # Check-ins by hour of the gym's day.
        hours = {
            r["hour"]: r["count"]
            for r in Attendance.objects.filter(
                gym=gym, date__gte=date_from, date__lte=date_to
            )
            .annotate(hour=ExtractHour("checked_in_at", tzinfo=tz))
            .values("hour")
            .annotate(count=Count("id"))
            .order_by()
        }
        peak_hours = [{"hour": h, "count": hours.get(h, 0)} for h in range(24)]

        # Money per paying member.
        paid = Payment.objects.filter(
            gym=gym, is_void=False, paid_on__gte=date_from, paid_on__lte=date_to
        ).aggregate(total=Sum("amount"), members=Count("member", distinct=True))
        revenue_total = paid["total"] or Decimal("0.00")
        paying = paid["members"] or 0
        average = (
            (revenue_total / paying).quantize(Decimal("0.01")) if paying else Decimal("0.00")
        )

        return Response(
            {
                "date_from": date_from.isoformat(),
                "date_to": date_to.isoformat(),
                "group": group,
                "new_members": {"total": new_members, "members_at_start": members_at_start},
                "plans": {"first_purchases": first_purchases, "renewals": renewals},
                "renewal": {
                    "ended": ended,
                    "renewed": renewed,
                    "churned": ended - renewed,
                    "rate": rate,
                },
                "peak_hours": peak_hours,
                "revenue": {
                    "total": revenue_total,
                    "paying_members": paying,
                    "avg_per_paying_member": average,
                },
                "by_period": [
                    {"period": k.isoformat(), **v} for k, v in sorted(series.items())
                ],
            }
        )