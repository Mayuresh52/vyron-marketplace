"""Public list of amenity names, used by the search filter."""

from rest_framework import generics
from rest_framework.response import Response

from .models import Amenity
from .public import PublicView


class PublicAmenityListView(PublicView, generics.ListAPIView):
    pagination_class = None

    def list(self, request, *args, **kwargs):
        names = (
            Amenity.objects.filter(is_active=True)
            .order_by("name")
            .values_list("name", flat=True)
        )
        return Response(list(names))
