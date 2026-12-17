from django.urls import path

from .photos import ListingPhotoDetailView, ListingPhotoView
from .views import ListingView

urlpatterns = [
    path("marketplace/listing/", ListingView.as_view(), name="marketplace-listing"),
    path("marketplace/listing/photos/", ListingPhotoView.as_view(), name="marketplace-photos"),
    path("marketplace/listing/photos/<int:pk>/", ListingPhotoDetailView.as_view(), name="marketplace-photo"),
]