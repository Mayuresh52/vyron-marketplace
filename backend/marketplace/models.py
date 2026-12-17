from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models import Q

from gyms.tenancy import TenantOwnedModel


class Amenity(models.Model):
    """Platform-wide lookup (Parking, Shower, AC...). Not gym-owned: only admins edit it."""

    name = models.CharField(max_length=60, unique=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "amenities"

    def __str__(self):
        return self.name


class Listing(TenantOwnedModel):
    """The public marketplace profile of one gym/turf/academy/club."""

    class OrgType(models.TextChoices):
        GYM = "gym", "Gym"
        TURF = "turf", "Turf"
        ACADEMY = "academy", "Academy"
        CLUB = "club", "Club"

    org_type = models.CharField(
        max_length=20, choices=OrgType.choices, default=OrgType.GYM
    )
    description = models.TextField(blank=True)
    latitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True,
        validators=[MinValueValidator(-90), MaxValueValidator(90)],
    )
    longitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True,
        validators=[MinValueValidator(-180), MaxValueValidator(180)],
    )
    public_phone = models.CharField(max_length=20, blank=True)
    whatsapp_number = models.CharField(max_length=20, blank=True)
    amenities = models.ManyToManyField(Amenity, blank=True, related_name="listings")
    # OFF by default: nothing appears on the marketplace until the owner opts in.
    is_public = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            # One listing per gym.
            models.UniqueConstraint(fields=["gym"], name="one_listing_per_gym"),
            # A public listing must have a location, or nearby search can't place it.
            models.CheckConstraint(
                condition=Q(is_public=False)
                | (Q(latitude__isnull=False) & Q(longitude__isnull=False)),
                name="public_listing_needs_location",
            ),
        ]

    def __str__(self):
        return f"{self.gym.name} ({self.org_type})"