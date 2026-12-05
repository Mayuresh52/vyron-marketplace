import re

from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Gym, GymMembership
from .tenancy import HasGymAccess

Role = GymMembership.Role

# 15 characters: 2 digits, 5 letters, 4 digits, 1 letter, 1 letter or digit, "Z",
# 1 letter or digit. This only checks the SHAPE, it does not prove the number is real.
GST_PATTERN = re.compile(r"^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$")
PHONE_PATTERN = re.compile(r"^[0-9+\-()\s]{7,20}$")


class GymProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = Gym
        # Only these can ever be changed. Everything else on Gym is off limits.
        fields = [
            "name", "address", "city", "state",
            "contact_phone", "gst_number", "gst_rate", "timings", "code",
        ]
        read_only_fields = ["code"]

    def validate_name(self, value):
        value = " ".join(value.split())
        if not value:
            raise serializers.ValidationError("The gym name cannot be empty.")
        return value

    def validate_contact_phone(self, value):
        value = value.strip()
        if value and not PHONE_PATTERN.match(value):
            raise serializers.ValidationError("Enter a valid phone number.")
        return value

    def validate_gst_number(self, value):
        value = value.strip().upper()
        if value and not GST_PATTERN.match(value):
            raise serializers.ValidationError(
                "A GST number has 15 characters, for example 27ABCDE1234F1Z5."
            )
        return value


class GymProfileView(APIView):
    """The owner reads and edits the details of their own gym."""

    permission_classes = [HasGymAccess]
    read_roles = (Role.OWNER,)
    write_roles = (Role.OWNER,)

    def get(self, request):
        return Response(GymProfileSerializer(request.gym).data)

    def patch(self, request):
        serializer = GymProfileSerializer(request.gym, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)