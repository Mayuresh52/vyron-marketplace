from django.db import IntegrityError, transaction
from rest_framework.exceptions import APIException

from gyms.timeutils import gym_today
from memberships.models import MemberSubscription

from .models import Attendance


class CheckInRefused(APIException):
    """A refusal the frontend can recognise by its 'code'."""

    def __init__(self, code, message, status_code=409):
        self.status_code = status_code
        super().__init__(detail={"code": code, "detail": message}, code=code)


def check_in(*, gym, member, user, override=False, method=Attendance.Method.MANUAL):
    """Decide whether a member may enter, and record the visit if so.

    Expiry rule: a member whose plan ended up to gym.grace_days days ago is
    refused, but staff may override. Past that, or with no plan at all, the
    visit is refused and no override is possible: the plan must be renewed.
    """
    if not member.is_active:
        raise CheckInRefused(
            "member_inactive",
            "This member is deactivated. Reactivate them before checking in.",
            status_code=400,
        )

    today = gym_today(gym)  # the gym's own calendar day, not the server's
    if Attendance.objects.filter(gym=gym, member=member, date=today).exists():
        raise CheckInRefused("already_checked_in", "This member has already checked in today.")

    subscription = (
        MemberSubscription.objects.filter(
            gym=gym,
            member=member,
            is_cancelled=False,
            start_date__lte=today,
            end_date__gte=today,
        )
        .order_by("-end_date")
        .first()
    )

    if subscription is None:
        last_ended = (
            MemberSubscription.objects.filter(
                gym=gym, member=member, is_cancelled=False, end_date__lt=today
            )
            .order_by("-end_date")
            .first()
        )
        days_over = (today - last_ended.end_date).days if last_ended else None

        if days_over is None:
            raise CheckInRefused(
                "plan_expired",
                "This member has no active membership. Please sell or renew a plan.",
            )
        if days_over > gym.grace_days:
            raise CheckInRefused(
                "plan_expired",
                f"Membership ended {days_over} days ago, past the {gym.grace_days}-day "
                "grace period. Renewal is required.",
            )
        if not override:
            raise CheckInRefused(
                "no_active_subscription",
                f"Membership ended {days_over} days ago. Staff can admit within the grace period.",
            )

    try:
        with transaction.atomic():
            attendance = Attendance.objects.create(
                gym=gym,
                member=member,
                date=today,
                was_override=subscription is None,  # an override was actually needed
                method=method,
                recorded_by=user,
            )
    except IntegrityError:
        # Two taps at the same instant: the database constraint caught the second.
        raise CheckInRefused("already_checked_in", "This member has already checked in today.")

    return attendance, subscription, today