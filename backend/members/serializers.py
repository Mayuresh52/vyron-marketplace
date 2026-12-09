from decimal import Decimal

from gyms.access import role_has
from gyms.timeutils import gym_today

from rest_framework import serializers

from .models import Member
from .phone import PHONE_PATTERN, clean_phone


class MemberSerializer(serializers.ModelSerializer):
    current_subscription = serializers.SerializerMethodField()
    pending_due = serializers.SerializerMethodField()
    class Meta:
        model = Member
        # 'gym' and 'created_by' are deliberately NOT listed:
        # the server sets them, the client can never send them.
        fields = [
            "id",
            "full_name",
            "phone",
            "email",
            "gender",
            "date_of_birth",
            "address",
            "emergency_contact",
            "current_subscription",
            "pending_due",
            "cp_balance",
            "is_active",
            "created_at",
        ]
        read_only_fields = ["id", "created_at", "cp_balance"]

    def get_pending_due(self, obj):
        """Same rule as the Payments page. Sent only when the role has the
        "view_payments" switch (owner always has it)."""
        request = self.context["request"]
        membership = getattr(request, "membership", None)
        if membership is None or not role_has(request.gym, membership.role, "view_payments"):
            return None
        total = Decimal("0.00")
        for sub in obj.subscriptions.all():
            if sub.is_cancelled:
                continue
            paid = sum((p.amount for p in sub.payments.all() if not p.is_void), Decimal("0.00"))
            if sub.price > paid:
                total += sub.price - paid
        return total

    def get_current_subscription(self, obj):
        """The plan the front desk cares about: the one that ends last (not cancelled)."""
        today = gym_today(self.context["request"].gym)
        subs = [s for s in obj.subscriptions.all() if not s.is_cancelled]
        if not subs:
            return None
        latest = max(subs, key=lambda s: s.end_date)
        if any(s.start_date <= today <= s.end_date for s in subs):
            state = "active"
        elif any(s.start_date > today for s in subs):
            state = "upcoming"
        else:
            state = "expired"
        return {
            "plan_name": latest.plan_name,
            "end_date": latest.end_date.isoformat(),
            "days_left": (latest.end_date - today).days,
            "status": state,
        }

    def validate_phone(self, value):
        cleaned = clean_phone(value)
        if not PHONE_PATTERN.match(cleaned):
            raise serializers.ValidationError("Enter a valid phone number.")

        # Duplicate check inside the CURRENT gym only.
        gym = self.context["request"].gym
        existing = Member.objects.filter(gym=gym, phone=cleaned)
        if self.instance:
            existing = existing.exclude(pk=self.instance.pk)
        if existing.exists():
            raise serializers.ValidationError(
                "A member with this phone number already exists in your gym."
            )
        return cleaned

    def validate_date_of_birth(self, value):
        if value and value > gym_today(self.context["request"].gym):
            raise serializers.ValidationError("Date of birth cannot be in the future.")
        return value