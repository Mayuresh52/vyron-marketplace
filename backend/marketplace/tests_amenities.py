from django.core.cache import cache
from django.urls import reverse
from rest_framework.test import APITestCase

from .models import Amenity


class PublicAmenityListTests(APITestCase):
    def setUp(self):
        cache.clear()  # reset the rate limit counter
        self.url = reverse("public-amenities")

    def test_anyone_gets_sorted_active_names(self):
        Amenity.objects.create(name="Hidden test amenity", is_active=False)
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200)
        names = response.json()
        self.assertIn("Parking", names)
        self.assertNotIn("Hidden test amenity", names)
        expected = Amenity.objects.filter(is_active=True).order_by("name")
        self.assertEqual(names, [a.name for a in expected])

    def test_nobody_can_write(self):
        response = self.client.post(self.url, {"name": "Pool"})
        self.assertEqual(response.status_code, 405)
