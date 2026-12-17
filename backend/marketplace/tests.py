from decimal import Decimal

from django.db import IntegrityError, transaction
from django.test import TestCase
from rest_framework.test import APIClient

from marketplace.models import Amenity, Listing
from reports.tests import make_gym, make_user

URL = "/api/marketplace/listing/"


class ListingApiTests(TestCase):
    def setUp(self):
        self.gym_a = make_gym("Gym A")
        self.gym_b = make_gym("Gym B")
        self.owner_a = make_user("owner-a@example.com", self.gym_a, "owner")
        self.owner_b = make_user("owner-b@example.com", self.gym_b, "owner")
        self.parking, _ = Amenity.objects.get_or_create(name="Parking")
        self.shower, _ = Amenity.objects.get_or_create(name="Shower")
        self.client = APIClient()
        self.client.force_login(self.owner_a)

    def patch(self, data):
        return self.client.patch(URL, data, format="json")

    # ---- reading ----

    def test_first_get_creates_a_private_empty_listing(self):
        body = self.client.get(URL).json()
        self.assertFalse(body["is_public"])
        self.assertEqual(body["org_type"], "gym")
        self.assertEqual(body["gym"]["name"], "Gym A")
        self.assertEqual(Listing.objects.filter(gym=self.gym_a).count(), 1)
        self.client.get(URL)  # a second visit must not create another
        self.assertEqual(Listing.objects.filter(gym=self.gym_a).count(), 1)

    def test_amenity_options_list_only_active_amenities(self):
        hidden = Amenity.objects.create(name="Hidden", is_active=False)
        names = [a["name"] for a in self.client.get(URL).json()["amenity_options"]]
        self.assertIn("Parking", names)
        self.assertNotIn(hidden.name, names)

    # ---- updating ----

    def test_owner_can_update_details_and_amenities(self):
        response = self.patch({
            "org_type": "turf",
            "description": "Floodlit 5-a-side turf",
            "latitude": "18.520000",
            "longitude": "73.856000",
            "public_phone": "+91 98765 43210",
            "whatsapp_number": "9876543210",
            "amenities": [self.parking.id, self.shower.id],
        })
        self.assertEqual(response.status_code, 200)
        listing = Listing.objects.get(gym=self.gym_a)
        self.assertEqual(listing.org_type, "turf")
        self.assertEqual(listing.latitude, Decimal("18.52"))
        self.assertEqual(
            set(listing.amenities.values_list("name", flat=True)), {"Parking", "Shower"}
        )

    def test_public_needs_coordinates(self):
        response = self.patch({"is_public": True})
        self.assertEqual(response.status_code, 400)
        self.assertIn("is_public", response.json())
        self.assertFalse(Listing.objects.get(gym=self.gym_a).is_public)

    def test_public_works_with_coordinates_in_same_request(self):
        response = self.patch(
            {"is_public": True, "latitude": "18.52", "longitude": "73.85"}
        )
        self.assertEqual(response.status_code, 200)
        self.assertTrue(Listing.objects.get(gym=self.gym_a).is_public)

    def test_public_works_when_coordinates_were_saved_earlier(self):
        self.patch({"latitude": "18.52", "longitude": "73.85"})
        self.assertEqual(self.patch({"is_public": True}).status_code, 200)

    def test_bad_values_are_rejected(self):
        self.assertEqual(self.patch({"latitude": "95"}).status_code, 400)
        self.assertEqual(self.patch({"longitude": "-181"}).status_code, 400)
        self.assertEqual(self.patch({"public_phone": "abc"}).status_code, 400)
        self.assertEqual(self.patch({"org_type": "spaceship"}).status_code, 400)

    def test_unknown_and_inactive_amenities_are_rejected(self):
        hidden = Amenity.objects.create(name="Hidden", is_active=False)
        self.assertEqual(self.patch({"amenities": [999999]}).status_code, 400)
        self.assertEqual(self.patch({"amenities": [hidden.id]}).status_code, 400)

    def test_only_get_and_patch_are_allowed(self):
        self.assertEqual(self.client.post(URL, {}, format="json").status_code, 405)
        self.assertEqual(self.client.delete(URL).status_code, 405)

    # ---- tenant isolation (Gym A vs Gym B) ----

    def test_each_owner_only_sees_and_changes_their_own_listing(self):
        self.patch({"description": "Belongs to A"})
        client_b = APIClient()
        client_b.force_login(self.owner_b)
        body_b = client_b.get(URL).json()
        self.assertEqual(body_b["description"], "")
        self.assertEqual(body_b["gym"]["name"], "Gym B")
        client_b.patch(URL, {"description": "Belongs to B"}, format="json")
        self.assertEqual(Listing.objects.get(gym=self.gym_a).description, "Belongs to A")
        self.assertEqual(Listing.objects.get(gym=self.gym_b).description, "Belongs to B")

    def test_client_cannot_choose_the_gym(self):
        self.patch({"gym": self.gym_b.id, "description": "x"})
        self.assertFalse(Listing.objects.filter(gym=self.gym_b).exists())
        self.assertEqual(Listing.objects.get(gym=self.gym_a).description, "x")

    # ---- roles ----

    def test_receptionist_and_trainer_are_blocked(self):
        for role in ("receptionist", "trainer"):
            user = make_user(f"{role}@example.com", self.gym_a, role)
            self.client.force_login(user)
            self.assertEqual(self.client.get(URL).status_code, 403, role)
            self.assertEqual(self.patch({"description": "x"}).status_code, 403, role)

    def test_anonymous_is_rejected(self):
        self.assertIn(APIClient().get(URL).status_code, (401, 403))
        self.assertIn(APIClient().patch(URL, {}, format="json").status_code, (401, 403))


class ListingDatabaseRuleTests(TestCase):
    """The database itself refuses bad rows, even if the code has a bug."""

    def setUp(self):
        self.gym = make_gym("Gym A")

    def test_public_listing_without_location_is_refused(self):
        with self.assertRaises(IntegrityError), transaction.atomic():
            Listing.objects.create(gym=self.gym, is_public=True)

    def test_one_listing_per_gym(self):
        Listing.objects.create(gym=self.gym)
        with self.assertRaises(IntegrityError), transaction.atomic():
            Listing.objects.create(gym=self.gym)

    def test_new_listing_is_private_by_default(self):
        self.assertFalse(Listing.objects.create(gym=self.gym).is_public)