from rest_framework.response import Response
from rest_framework.views import APIView

from gyms.models import GymMembership
from gyms.tenancy import HasGymAccess

from .models import Amenity, Listing
from .serializers import ListingSerializer
from .photos import photo_payload

Role = GymMembership.Role


class ListingView(APIView):
    """The owner reads and edits the public listing of their own gym."""

    permission_classes = [HasGymAccess]
    read_roles = (Role.OWNER,)
    write_roles = (Role.OWNER,)

    def _payload(self, listing):
        data = dict(ListingSerializer(listing).data)
        gym = listing.gym
        # Read-only preview of what the card will also show (comes from Gym).
        data["gym"] = {
            "name": gym.name, "city": gym.city,
            "address": gym.address, "timings": gym.timings,
        }
        data["amenity_options"] = list(
            Amenity.objects.filter(is_active=True).values("id", "name")
        )
        data["photos"] = photo_payload(listing)        
        return data

    def get(self, request):
        # First visit creates an empty, private listing for the owner's own gym.
        listing, _ = Listing.objects.get_or_create(gym=request.gym)
        return Response(self._payload(listing))

    def patch(self, request):
        listing, _ = Listing.objects.get_or_create(gym=request.gym)
        serializer = ListingSerializer(listing, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(self._payload(serializer.instance))