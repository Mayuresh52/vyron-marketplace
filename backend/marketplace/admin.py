from django.contrib import admin

from .models import Amenity, Listing


@admin.register(Amenity)
class AmenityAdmin(admin.ModelAdmin):
    list_display = ("name", "is_active")
    search_fields = ("name",)


@admin.register(Listing)
class ListingAdmin(admin.ModelAdmin):
    list_display = ("gym", "org_type", "is_public", "updated_at")
    list_filter = ("org_type", "is_public")