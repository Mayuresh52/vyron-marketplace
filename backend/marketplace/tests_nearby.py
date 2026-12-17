from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

from marketplace.models import Amenity, Listing
from reports.tests import make_gym

LIST = "/api/marketplace/public/listings/"
PUNE = {"lat": "18.5204", "lng": "73.8567"}


def make_listing(name, lat, lng, city="Pune", org_type="gym", public=True):
    gym = make_gym(name)
    gym.city = city
    gym.save()
    return Listing.objects.create(
        gym=gym, latitude=lat, longitude=lng, org_type=org_type, is_public=public
    )


class NearbySearchTests(TestCase):
    def setUp(self):
        cache.clear()  # throttle counters live in the cache
        # Names are in reverse distance order, so sorting by name would fail.
        self.near = make_listing("C Near", "18.5300", "73.8600")
        self.mid = make_listing("B Mid", "18.6300", "73.8000", org_type="turf")
        self.far = make_listing("A Far", "19.0760", "72.8777", city="Mumbai")
        self.parking, _ = Amenity.objects.get_or_create(name="Parking")
        self.shower, _ = Amenity.objects.get_or_create(name="Shower")
        self.near.amenities.add(self.parking, self.shower)
        self.mid.amenities.add(self.parking)
        self.client = APIClient()

    def get(self, **params):
        return self.client.get(LIST, params)

    def names(self, **params):
        response = self.get(**params)
        self.assertEqual(response.status_code, 200, response.content)
        return [row["name"] for row in response.json()["results"]]

    # ---- distance ----

    def test_nearest_comes_first(self):
        self.assertEqual(self.names(**PUNE), ["C Near", "B Mid", "A Far"])

    def test_distance_is_shown_and_about_right(self):
        rows = self.get(**PUNE).json()["results"]
        self.assertLess(rows[0]["distance_km"], 2)
        # Pune to Mumbai is about 120 km in a straight line.
        self.assertAlmostEqual(rows[2]["distance_km"], 120, delta=5)

    def test_no_location_means_no_distance_and_name_order(self):
        rows = self.get().json()["results"]
        self.assertEqual([r["name"] for r in rows], ["A Far", "B Mid", "C Near"])
        self.assertNotIn("distance_km", rows[0])

    def test_same_spot_is_zero_km(self):
        row = self.get(lat="18.53", lng="73.86").json()["results"][0]
        self.assertEqual(row["distance_km"], 0)

    def test_nearest_order_holds_across_pages(self):
        self.assertEqual(self.names(page_size=1, page=2, **PUNE), ["B Mid"])

    # ---- filters ----

    def test_city_ignores_capital_letters(self):
        self.assertEqual(self.names(city="mUMBAI"), ["A Far"])

    def test_type(self):
        self.assertEqual(self.names(org_type="turf"), ["B Mid"])

    def test_every_chosen_amenity_is_required(self):
        self.assertEqual(self.names(amenity="parking"), ["B Mid", "C Near"])
        self.assertEqual(self.names(amenity=["Parking", "Shower"]), ["C Near"])

    def test_filters_work_together_with_distance(self):
        self.assertEqual(
            self.names(amenity="Parking", city="Pune", **PUNE), ["C Near", "B Mid"]
        )

    def test_empty_values_are_ignored(self):
        self.assertEqual(len(self.names(lat="", lng="", city="", org_type="", amenity="")), 3)

    # ---- safety ----

    def test_bad_values_give_400(self):
        Amenity.objects.create(name="Old thing", is_active=False)
        bad = [
            {"lat": "18.5"},
            {"lng": "73.8"},
            {"lat": "95", "lng": "73"},
            {"lat": "18", "lng": "181"},
            {"lat": "abc", "lng": "73"},
            {"lat": "nan", "lng": "73"},
            {"lat": "18", "lng": "inf"},
            {"org_type": "spaceship"},
            {"amenity": "No such thing"},
            {"amenity": "Old thing"},
            {"amenity": ["Parking"] * 11},
            {"city": "x" * 101},
        ]
        for params in bad:
            cache.clear()
            self.assertEqual(self.get(**params).status_code, 400, params)

    def test_private_and_inactive_never_appear_in_a_search(self):
        hidden = make_listing("Hidden", "18.5204", "73.8567", public=False)
        closed = make_listing("Closed", "18.5204", "73.8567")
        closed.gym.is_active = False
        closed.gym.save()
        for params in ({**PUNE}, {"city": "Pune"}, {"org_type": "gym"}):
            found = self.names(**params)
            self.assertNotIn(hidden.gym.name, found)
            self.assertNotIn(closed.gym.name, found)
