from django.urls import path

from .amenities import PublicAmenityListView
from .photos import ListingPhotoDetailView, ListingPhotoView
from .public import PublicListingDetailView, PublicListingListView
from .views import ListingView

urlpatterns = [
    path("marketplace/public/amenities/", PublicAmenityListView.as_view(), name="public-amenities"),
    path("marketplace/public/listings/", PublicListingListView.as_view(), name="public-listings"),
    path("marketplace/public/listings/<slug:code>/", PublicListingDetailView.as_view(), name="public-listing"),
    path("marketplace/listing/", ListingView.as_view(), name="marketplace-listing"),
    path("marketplace/listing/photos/", ListingPhotoView.as_view(), name="marketplace-photos"),
    path("marketplace/listing/photos/<int:pk>/", ListingPhotoDetailView.as_view(), name="marketplace-photo"),
]
