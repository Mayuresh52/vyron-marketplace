
import io
import os
import shutil
import tempfile

from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import IntegrityError, transaction
from django.test import TestCase, override_settings
from PIL import Image
from rest_framework.test import APIClient

from marketplace.models import Listing, ListingPhoto
from reports.tests import make_gym, make_user

TEMP_MEDIA = tempfile.mkdtemp()  # tests never write into backend/media
PHOTOS = "/api/marketplace/listing/photos/"


def image_file(name="a.png", fmt="PNG", size=(10, 10)):
    buf = io.BytesIO()
    Image.new("RGB", size, "red").save(buf, fmt)
    return SimpleUploadedFile(name, buf.getvalue(), content_type="image/png")


@override_settings(MEDIA_ROOT=TEMP_MEDIA)
class ListingPhotoTests(TestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.addClassCleanup(shutil.rmtree, TEMP_MEDIA, ignore_errors=True)

    def setUp(self):
        self.gym_a = make_gym("Gym A")
        self.gym_b = make_gym("Gym B")
        self.owner_a = make_user("owner-a@example.com", self.gym_a, "owner")
        self.owner_b = make_user("owner-b@example.com", self.gym_b, "owner")
        self.client = APIClient()
        self.client.force_login(self.owner_a)

    def upload(self, file=None, client=None):
        return (client or self.client).post(
            PHOTOS, {"image": file or image_file()}, format="multipart"
        )

    # ---- uploading ----

    def test_first_photo_becomes_the_cover_and_second_does_not(self):
        self.assertEqual(self.upload().status_code, 201)
        self.upload()
        photos = ListingPhoto.objects.filter(gym=self.gym_a).order_by("id")
        self.assertEqual([p.is_cover for p in photos], [True, False])

    def test_listing_shows_photos_with_urls(self):
        self.upload()
        body = self.client.get("/api/marketplace/listing/").json()
        self.assertEqual(len(body["photos"]), 1)
        self.assertTrue(body["photos"][0]["is_cover"])
        self.assertIn("listing_photos/", body["photos"][0]["url"])

    def test_at_most_eight_photos(self):
        for _ in range(8):
            self.assertEqual(self.upload().status_code, 201)
        self.assertEqual(self.upload().status_code, 400)
        self.assertEqual(ListingPhoto.objects.filter(gym=self.gym_a).count(), 8)

    def test_bad_files_are_rejected(self):
        not_image = SimpleUploadedFile("a.png", b"not an image")
        too_big = SimpleUploadedFile("big.png", b"x" * (5 * 1024 * 1024 + 1))
        gif = image_file("a.gif", fmt="GIF")
        for bad in (not_image, too_big, gif):
            self.assertEqual(self.upload(bad).status_code, 400)
        self.assertEqual(self.client.post(PHOTOS, {}, format="multipart").status_code, 400)
        self.assertEqual(ListingPhoto.objects.count(), 0)

    # ---- cover and delete ----

    def test_set_cover_keeps_exactly_one_cover(self):
        self.upload()
        self.upload()
        second = ListingPhoto.objects.filter(gym=self.gym_a).order_by("id")[1]
        response = self.client.patch(f"{PHOTOS}{second.id}/", {"is_cover": True}, format="json")
        self.assertEqual(response.status_code, 200)
        covers = ListingPhoto.objects.filter(gym=self.gym_a, is_cover=True)
        self.assertEqual([c.id for c in covers], [second.id])

    def test_patch_without_is_cover_true_is_400(self):
        self.upload()
        photo = ListingPhoto.objects.get()
        self.assertEqual(self.client.patch(f"{PHOTOS}{photo.id}/", {}, format="json").status_code, 400)
        self.assertEqual(
            self.client.patch(f"{PHOTOS}{photo.id}/", {"is_cover": False}, format="json").status_code, 400
        )

    def test_delete_removes_row_and_file(self):
        self.upload()
        photo = ListingPhoto.objects.get()
        path = photo.image.path
        self.assertTrue(os.path.exists(path))
        self.assertEqual(self.client.delete(f"{PHOTOS}{photo.id}/").status_code, 200)
        self.assertFalse(ListingPhoto.objects.exists())
        self.assertFalse(os.path.exists(path))

    def test_deleting_the_cover_promotes_another_photo(self):
        self.upload()
        self.upload()
        first, second = ListingPhoto.objects.filter(gym=self.gym_a).order_by("id")
        self.client.delete(f"{PHOTOS}{first.id}/")
        second.refresh_from_db()
        self.assertTrue(second.is_cover)

    # ---- tenant isolation (Gym A vs Gym B) ----

    def test_other_gyms_photo_is_a_404(self):
        self.upload()
        photo = ListingPhoto.objects.get()
        client_b = APIClient()
        client_b.force_login(self.owner_b)
        self.assertEqual(client_b.patch(f"{PHOTOS}{photo.id}/", {"is_cover": True}, format="json").status_code, 404)
        self.assertEqual(client_b.delete(f"{PHOTOS}{photo.id}/").status_code, 404)
        self.assertTrue(ListingPhoto.objects.filter(pk=photo.id).exists())

    def test_each_gym_has_its_own_photos(self):
        self.upload()
        client_b = APIClient()
        client_b.force_login(self.owner_b)
        self.assertEqual(client_b.get("/api/marketplace/listing/").json()["photos"], [])
        self.upload(client=client_b)
        self.assertEqual(ListingPhoto.objects.filter(gym=self.gym_a).count(), 1)
        self.assertEqual(ListingPhoto.objects.filter(gym=self.gym_b).count(), 1)
        self.assertEqual(Listing.objects.count(), 2)

    # ---- roles ----

    def test_only_the_owner_can_manage_photos(self):
        self.upload()
        photo = ListingPhoto.objects.get()
        for role in ("receptionist", "trainer"):
            self.client.force_login(make_user(f"{role}@example.com", self.gym_a, role))
            self.assertEqual(self.upload().status_code, 403, role)
            self.assertEqual(self.client.delete(f"{PHOTOS}{photo.id}/").status_code, 403, role)
        anon = APIClient()
        self.assertIn(anon.post(PHOTOS, {}, format="multipart").status_code, (401, 403))

    # ---- database rule ----

    def test_database_refuses_two_covers_in_one_listing(self):
        listing = Listing.objects.create(gym=self.gym_a)
        ListingPhoto.objects.create(gym=self.gym_a, listing=listing, image="x.png", is_cover=True)
        with self.assertRaises(IntegrityError), transaction.atomic():
            ListingPhoto.objects.create(gym=self.gym_a, listing=listing, image="y.png", is_cover=True)