from rest_framework import serializers

from .models import MembershipPlan


class MembershipPlanSerializer(serializers.ModelSerializer):
    class Meta:
        model = MembershipPlan
        # 'gym' is deliberately NOT listed: clients can never set or change it.
        fields = ["id", "name", "duration_days", "price", "is_active"]

    def validate_name(self, value):
        gym = self.context["request"].gym
        existing = MembershipPlan.objects.filter(gym=gym, name__iexact=value)
        if self.instance:
            existing = existing.exclude(pk=self.instance.pk)
        if existing.exists():
            raise serializers.ValidationError("A plan with this name already exists.")
        return value