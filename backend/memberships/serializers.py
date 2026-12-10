from datetime import timedelta

from django.db.models import Max
from rest_framework import serializers

from gyms.fields import GymScopedPrimaryKeyField
from gyms.timeutils import gym_today
from members.models import Member

from .models import MemberSubscription, MembershipPlan

START_DAYS_BACK = 30  # a start date typed by staff may be this many days in the past
START_DAYS_AHEAD = 365  # ... and this many days ahead


class MembershipPlanSerializer(serializers.ModelSerializer):
    active_subscribers = serializers.IntegerField(read_only=True, default=0)
    total_purchases = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = MembershipPlan
        # 'gym' is deliberately NOT listed: clients can never set or change it.
        fields = [
            "id",
            "name",
            "duration_days",
            "price",
            "bonus_cp",
            "is_active",
            "active_subscribers",
            "total_purchases",
        ]

    def validate_price(self, value):
        if value <= 0:
            raise serializers.ValidationError("Price must be more than ₹0.")
        return value

    def validate_name(self, value):
        gym = self.context["request"].gym
        existing = MembershipPlan.objects.filter(gym=gym, name__iexact=value)
        if self.instance:
            existing = existing.exclude(pk=self.instance.pk)
        if existing.exists():
            raise serializers.ValidationError("A plan with this name already exists.")
        return value


class SubscriptionSerializer(serializers.ModelSerializer):
    member = GymScopedPrimaryKeyField(queryset=Member.objects.all())
    plan = GymScopedPrimaryKeyField(queryset=MembershipPlan.objects.all())
    member_name = serializers.CharField(source="member.full_name", read_only=True)
    status = serializers.SerializerMethodField()

    class Meta:
        model = MemberSubscription
        fields = [
            "id",
            "member",
            "member_name",
            "plan",
            "plan_name",
            "price",
            "bonus_cp",
            "loyalty_discount",
            "loyalty_cp_spent",
            "start_date",
            "end_date",
            "status",
            "is_cancelled",
            "created_at",
        ]
        # The client sends member, plan and optionally start_date. Everything
        # else is decided by the server.
        read_only_fields = [
            "plan_name",
            "price",
            "bonus_cp",
            "loyalty_discount",
            "loyalty_cp_spent",
            "end_date",
            "is_cancelled",
            "created_at",
        ]
        extra_kwargs = {"start_date": {"required": False}}

    def get_status(self, obj):
        # Work out "today" once per request, in the gym's own timezone.
        if "today" not in self.context:
            self.context["today"] = gym_today(self.context["request"].gym)
        return obj.status_on(self.context["today"])

    def validate(self, attrs):
        gym = self.context["request"].gym
        member, plan = attrs["member"], attrs["plan"]

        if not member.is_active:
            raise serializers.ValidationError({"member": "This member is deactivated."})
        if not plan.is_active:
            raise serializers.ValidationError({"plan": "This plan is no longer on sale."})

        today = gym_today(gym)
        start = attrs.get("start_date")
        if start is not None:
            # Only a date typed by staff is limited. The automatic renewal date
            # (the day after the current plan ends) is never blocked.
            earliest = today - timedelta(days=START_DAYS_BACK)
            latest = today + timedelta(days=START_DAYS_AHEAD)
            if not earliest <= start <= latest:
                raise serializers.ValidationError(
                    {
                        "start_date": (
                            f"Start date must be within {START_DAYS_BACK} days in the "
                            f"past and {START_DAYS_AHEAD} days ahead."
                        )
                    }
                )
        if start is None:
            # Renewal rule: start the day after the latest running or upcoming
            # subscription ends, otherwise start today.
            latest_end = MemberSubscription.objects.filter(
                gym=gym, member=member, is_cancelled=False, end_date__gte=today
            ).aggregate(Max("end_date"))["end_date__max"]
            start = latest_end + timedelta(days=1) if latest_end else today
        end = start + timedelta(days=plan.duration_days - 1)  # inclusive

        overlaps = MemberSubscription.objects.filter(
            gym=gym,
            member=member,
            is_cancelled=False,
            start_date__lte=end,
            end_date__gte=start,
        ).exists()
        if overlaps:
            raise serializers.ValidationError(
                "This member already has a subscription covering those dates."
            )

        attrs.update(
            start_date=start,
            end_date=end,
            plan_name=plan.name,  # copied, so price changes never rewrite history
            price=plan.price,
            bonus_cp=plan.bonus_cp,
        )
        return attrs