import re
from datetime import date

from rest_framework import serializers

from .models import Member

PHONE_PATTERN = re.compile(r"^\+?\d{7,15}$")


class MemberSerializer(serializers.ModelSerializer):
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
            "is_active",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]

    def validate_phone(self, value):
        cleaned = re.sub(r"[\s\-()]", "", value)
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
        if value and value > date.today():
            raise serializers.ValidationError("Date of birth cannot be in the future.")
        return value