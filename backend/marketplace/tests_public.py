import shutil
import tempfile
from unittest import mock

from django.core.cache import cache
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from marketplace.models import Amenity, Listing, ListingPhoto
from marketplace.public import PublicRateThrottle
from reports.tests import make_gym, make_user

TEMP_MEDIA = tempfile.mkdtemp()
LIST = "/api/marketplace/public/listings/"

CARD_KEYS = {"code", "name", "org_type", "city", "cover_url", "amenities", "sports", "plans_from"}
DETAIL_KEYS = CARD_KEYS | {
    "description", "address", "timings", "logo_url", "photos",
    "public_phone", "whatsapp_number", "latitude", "longitude",
    "plans",
}


def detail_url(gym):
    return f"{LIST}{gym.code}/"


def make_listing(gym, **extra):
    data = {"is_public": True, "latitude": "18.52", "longitude": "73.85"}
    data.update(extra)
    return Listing.objects.create(gym=gym, **data)


@override_settings(MEDIA_ROOT=TEMP_MEDIA)
class PublicListingTests(TestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.addClassCleanup(shutil.rmtree, TEMP_MEDIA, ignore_errors=True)

    def setUp(self):
        cache.clear()  # throttle counters live in the cache
        self.gym_a = make_gym("Gym A")
        self.gym_b = make_gym("Gym B")
        self.gym_a.city = "Pune"
        self.gym_a.contact_phone = "1111111111"
        self.gym_a.gst_number = "27ABCDE1234F1Z5"
        self.gym_a.save()
        self.a = make_listing(self.gym_a, description="About A", public_phone="9876543210")
        self.b = make_listing(self.gym_b, description="About B")
        self.client = APIClient()  # not logged in

    def names(self):
        return [row["name"] for row in self.client.get(LIST).json()["results"]]

    def photo(self, listing, name, cover=False):
        return ListingPhoto.objects.create(
            gym=listing.gym, listing=listing, image=f"listing_photos/{name}", is_cover=cover
        )

    # ---- who can read, and what ----

    def test_anyone_can_read_without_logging_in(self):
        self.assertEqual(self.client.get(LIST).status_code, 200)
        self.assertEqual(self.client.get(detail_url(self.gym_a)).status_code, 200)

    def test_card_and_detail_contain_only_whitelisted_fields(self):
        for row in self.client.get(LIST).json()["results"]:
            self.assertEqual(set(row), CARD_KEYS)
        response = self.client.get(detail_url(self.gym_a))
        self.assertEqual(set(response.json()), DETAIL_KEYS)
        text = response.content.decode()
        self.assertNotIn("1111111111", text)  # private gym phone
        self.assertNotIn("27ABCDE1234F1Z5", text)  # GST number

    def test_logged_in_staff_see_exactly_the_same_fields(self):
        self.client.force_login(make_user("o@example.com", self.gym_a, "owner"))
        body = self.client.get(detail_url(self.gym_b)).json()
        self.assertEqual(set(body), DETAIL_KEYS)

    def test_public_endpoints_are_read_only(self):
        for url in (LIST, detail_url(self.gym_a)):
            for method in ("post", "put", "patch", "delete"):
                response = getattr(self.client, method)(url, {}, format="json")
                self.assertEqual(response.status_code, 405, f"{method} {url}")

    # ---- what is hidden ----

    def test_private_listing_is_hidden_and_looks_like_it_does_not_exist(self):
        self.a.is_public = False
        self.a.save()
        self.assertEqual(self.names(), ["Gym B"])
        hidden = self.client.get(detail_url(self.gym_a))
        unknown = self.client.get(f"{LIST}no-such-gym-0000/")
        self.assertEqual(hidden.status_code, 404)
        self.assertEqual(unknown.status_code, 404)
        self.assertEqual(hidden.json(), unknown.json())

    def test_inactive_organisation_is_hidden(self):
        self.gym_a.is_active = False
        self.gym_a.save()
        self.assertEqual(self.names(), ["Gym B"])
        self.assertEqual(self.client.get(detail_url(self.gym_a)).status_code, 404)

    def test_switched_off_amenity_is_not_shown(self):
        on = Amenity.objects.create(name="Sauna")
        off = Amenity.objects.create(name="Old thing", is_active=False)
        self.a.amenities.add(on, off)
        body = self.client.get(detail_url(self.gym_a)).json()
        self.assertEqual(body["amenities"], ["Sauna"])

    # ---- tenant isolation and photos ----

    def test_each_page_shows_only_its_own_data(self):
        self.photo(self.a, "a.png", cover=True)
        self.photo(self.b, "b.png", cover=True)
        body = self.client.get(detail_url(self.gym_b)).json()
        self.assertEqual(body["name"], "Gym B")
        self.assertEqual(body["description"], "About B")
        self.assertEqual(body["public_phone"], "")
        self.assertEqual(len(body["photos"]), 1)
        self.assertTrue(body["photos"][0].endswith("b.png"))

    def test_card_uses_the_cover_photo_and_detail_lists_it_first(self):
        self.photo(self.a, "first.png")
        self.photo(self.a, "cover.png", cover=True)
        card = self.client.get(LIST).json()["results"][0]
        self.assertTrue(card["cover_url"].endswith("cover.png"))
        photos = self.client.get(detail_url(self.gym_a)).json()["photos"]
        self.assertTrue(photos[0].endswith("cover.png"))

    def test_no_photo_and_no_logo_give_null(self):
        body = self.client.get(detail_url(self.gym_a)).json()
        self.assertIsNone(body["cover_url"])
        self.assertIsNone(body["logo_url"])

    # ---- limits ----

    def test_page_size_is_20_and_never_more_than_50(self):
        for n in range(53):
            make_listing(make_gym(f"Extra {n:02}"))
        self.assertEqual(len(self.client.get(LIST).json()["results"]), 20)
        body = self.client.get(LIST, {"page_size": 1000}).json()
        self.assertEqual(len(body["results"]), 50)
        self.assertEqual(body["count"], 55)

    def test_number_of_database_queries_does_not_grow_with_cards(self):
        for n in range(5):
            make_listing(make_gym(f"Extra {n}"))
        with self.assertNumQueries(5):  # count, listings, photos, amenities, plans
            self.client.get(LIST)

    def test_too_many_requests_are_refused(self):
        with mock.patch.object(PublicRateThrottle, "THROTTLE_RATES", {"public_listing": "3/min"}):
            codes = [self.client.get(LIST).status_code for _ in range(3)]
            self.assertEqual(codes, [200, 200, 200])
            # The list and detail pages share one limit.
            self.assertEqual(self.client.get(detail_url(self.gym_a)).status_code, 429)
