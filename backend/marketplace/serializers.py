from rest_framework import serializers

from gyms.profile import PHONE_PATTERN

from .models import Amenity, Listing


class ListingSerializer(serializers.ModelSerializer):
    # Only active amenities from the shared list can be picked.
    amenities = serializers.PrimaryKeyRelatedField(
        many=True, required=False, queryset=Amenity.objects.filter(is_active=True)
    )

    class Meta:
        model = Listing
        # Only these can ever change. "gym" is never accepted from the client.
        fields = [
            "org_type", "description", "latitude", "longitude",
            "public_phone", "whatsapp_number", "amenities", "is_public",
        ]

    def _phone(self, value):
        value = value.strip()
        if value and not PHONE_PATTERN.match(value):
            raise serializers.ValidationError("Enter a valid phone number.")
        return value

    def validate_public_phone(self, value):
        return self._phone(value)

    def validate_whatsapp_number(self, value):
        return self._phone(value)

    def validate(self, attrs):
        # For a partial update, fall back to what is already saved.
        current = self.instance
        def final(name, default):
            return attrs.get(name, getattr(current, name, default))

        if final("is_public", False) and (
            final("latitude", None) is None or final("longitude", None) is None
        ):
            raise serializers.ValidationError(
                {"is_public": "Add latitude and longitude before making the listing public."}
            )
        return attrs