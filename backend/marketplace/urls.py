from django.urls import path

from .views import ListingView

urlpatterns = [
    path("marketplace/listing/", ListingView.as_view(), name="marketplace-listing"),
]