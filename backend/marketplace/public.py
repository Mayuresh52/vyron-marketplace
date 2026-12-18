"""The public marketplace: anyone can read it, nobody can write to it.

Every field sent out is listed by name below. Never switch these serializers to
ModelSerializer with "__all__": a new column must stay private until someone
chooses to publish it here.
"""

from django.db.models import Prefetch
from rest_framework import generics, serializers
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny
from rest_framework.renderers import JSONRenderer
from rest_framework.throttling import AnonRateThrottle

from memberships.models import MembershipPlan

from .models import Amenity, Listing
from .nearby import apply_search, read_search


def public_plans(listing):
    """Plans a visitor may see: on sale AND switched on by the owner, gym listings only.

    Clubs and turfs get their own fees later (M11), so gym plans never show on them.
    """
    if listing.org_type != Listing.OrgType.GYM:
        return []
    plans = listing.gym.public_plans  # filled by the prefetch in public_listings()
    return sorted(plans, key=lambda p: (p.duration_days, p.price))


class CardSerializer(serializers.Serializer):
    """One search result."""

    code = serializers.CharField(source="gym.code")
    name = serializers.CharField(source="gym.name")
    org_type = serializers.CharField()
    city = serializers.CharField(source="gym.city")
    cover_url = serializers.SerializerMethodField()
    amenities = serializers.SerializerMethodField()
    # Sports (or, for a gym, fitness activities) the organisation offers.
    sports = serializers.ListField(child=serializers.CharField(), read_only=True)
    # Cheapest public plan with its length, or null. Never invented.
    plans_from = serializers.SerializerMethodField()

    def get_cover_url(self, listing):
        # The model orders photos cover first.
        photos = listing.photos.all()
        return photos[0].image.url if photos else None

    def get_amenities(self, listing):
        return [a.name for a in listing.amenities.all()]

    def get_plans_from(self, listing):
        plans = public_plans(listing)
        if not plans:
            return None
        cheapest = min(plans, key=lambda p: (p.price, p.duration_days))
        return {"price": str(cheapest.price), "duration_days": cheapest.duration_days}

    def to_representation(self, listing):
        data = super().to_representation(listing)
        # Only present when the visitor sent a location.
        if hasattr(listing, "distance_km"):
            data["distance_km"] = round(listing.distance_km, 1)
        return data


class DetailSerializer(CardSerializer):
    """Everything on one organisation's page."""

    description = serializers.CharField()
    address = serializers.CharField(source="gym.address")
    timings = serializers.CharField(source="gym.timings")
    logo_url = serializers.SerializerMethodField()
    photos = serializers.SerializerMethodField()
    public_phone = serializers.CharField()
    whatsapp_number = serializers.CharField()
    latitude = serializers.DecimalField(max_digits=9, decimal_places=6)
    longitude = serializers.DecimalField(max_digits=9, decimal_places=6)
    # Name, length and price only. No ids, no bonus CP.
    plans = serializers.SerializerMethodField()

    def get_logo_url(self, listing):
        return listing.gym.logo.url if listing.gym.logo else None

    def get_photos(self, listing):
        return [p.image.url for p in listing.photos.all()]

    def get_plans(self, listing):
        return [
            {"name": p.name, "duration_days": p.duration_days, "price": str(p.price)}
            for p in public_plans(listing)
        ]


def public_listings():
    """The only door to public data: opted-in listings of active organisations."""
    return (
        Listing.objects.filter(is_public=True, gym__is_active=True)
        .select_related("gym")
        .prefetch_related(
            "photos",
            Prefetch("amenities", queryset=Amenity.objects.filter(is_active=True)),
            Prefetch(
                "gym__membershipplan_set",
                queryset=MembershipPlan.objects.filter(is_active=True, is_public=True),
                to_attr="public_plans",
            ),
        )
        .order_by("gym__name", "id")
    )


class PublicRateThrottle(AnonRateThrottle):
    scope = "public_listing"


class CardPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 50


class PublicView:
    # No login is read at all, so an old or broken session changes nothing.
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [PublicRateThrottle]
    renderer_classes = [JSONRenderer]

    def get_queryset(self):
        return public_listings()


class PublicListingListView(PublicView, generics.ListAPIView):
    serializer_class = CardSerializer
    pagination_class = CardPagination

    def get_queryset(self):
        return apply_search(public_listings(), read_search(self.request.query_params))


class PublicListingDetailView(PublicView, generics.RetrieveAPIView):
    serializer_class = DetailSerializer
    lookup_field = "gym__code"
    lookup_url_kwarg = "code"