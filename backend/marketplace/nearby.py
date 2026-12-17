"""Search filters and distance sorting for the public listing list.

Everything here only narrows or re-orders what public_listings() already allows.
"""

import math

from django.db.models import F, FloatField, Value
from django.db.models.functions import ASin, Cast, Cos, Least, Power, Radians, Sin, Sqrt
from rest_framework import serializers

from .models import Amenity, Listing

EARTH_RADIUS_KM = 6371.0
MAX_AMENITY_FILTERS = 10


class SearchSerializer(serializers.Serializer):
    """Checks what the visitor typed in the address bar."""

    lat = serializers.FloatField(required=False, min_value=-90, max_value=90)
    lng = serializers.FloatField(required=False, min_value=-180, max_value=180)
    city = serializers.CharField(required=False, max_length=100)
    org_type = serializers.ChoiceField(required=False, choices=Listing.OrgType.choices)
    amenity = serializers.ListField(
        required=False,
        child=serializers.CharField(max_length=60),
        max_length=MAX_AMENITY_FILTERS,
    )

    def validate(self, attrs):
        # "nan" slips past the min/max checks, so refuse it by hand.
        for name in ("lat", "lng"):
            if name in attrs and not math.isfinite(attrs[name]):
                raise serializers.ValidationError({name: "A valid number is required."})
        if ("lat" in attrs) != ("lng" in attrs):
            raise serializers.ValidationError({"lat": "Send both lat and lng, or neither."})

        amenities = []
        for name in attrs.get("amenity", []):
            found = Amenity.objects.filter(is_active=True, name__iexact=name).first()
            if found is None:
                raise serializers.ValidationError({"amenity": f"Unknown amenity: {name}"})
            amenities.append(found)
        attrs["amenity"] = amenities
        return attrs


def read_search(query_params):
    # An empty box such as ?city= means "no filter".
    data = {
        key: query_params[key]
        for key in ("lat", "lng", "city", "org_type")
        if query_params.get(key, "").strip()
    }
    amenity = [a for a in query_params.getlist("amenity") if a.strip()]
    if amenity:
        data["amenity"] = amenity
    serializer = SearchSerializer(data=data)
    serializer.is_valid(raise_exception=True)
    return serializer.validated_data


def distance_km(lat, lng):
    """Haversine formula, worked out by the database so paging stays correct."""
    lat_column = Radians(Cast(F("latitude"), FloatField()))
    lng_column = Radians(Cast(F("longitude"), FloatField()))
    lat_here = Value(math.radians(lat), output_field=FloatField())
    lng_here = Value(math.radians(lng), output_field=FloatField())
    a = Power(Sin((lat_column - lat_here) / 2.0), 2) + Cos(lat_here) * Cos(
        lat_column
    ) * Power(Sin((lng_column - lng_here) / 2.0), 2)
    # Least() guards against rounding pushing the value just above 1.
    return 2.0 * EARTH_RADIUS_KM * ASin(Sqrt(Least(a, Value(1.0))), output_field=FloatField())


def apply_search(queryset, search):
    if "city" in search:
        queryset = queryset.filter(gym__city__iexact=search["city"])
    if "org_type" in search:
        queryset = queryset.filter(org_type=search["org_type"])
    for amenity in search["amenity"]:  # must have every one that was asked for
        queryset = queryset.filter(amenities=amenity)
    if "lat" in search:
        queryset = queryset.annotate(
            distance_km=distance_km(search["lat"], search["lng"])
        ).order_by("distance_km", "gym__name", "id")
    return queryset
