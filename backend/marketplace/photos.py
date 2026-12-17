from django.db import transaction
from django.shortcuts import get_object_or_404
from PIL import Image
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from gyms.models import GymMembership
from gyms.tenancy import HasGymAccess

from .models import Listing, ListingPhoto

Role = GymMembership.Role

MAX_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_PHOTOS = 8
MAX_PIXELS = 40_000_000
FORMATS = {"PNG": "png", "JPEG": "jpg", "WEBP": "webp"}


def photo_payload(listing):
    return [
        {"id": p.id, "url": p.image.url, "is_cover": p.is_cover}
        for p in listing.photos.all()
    ]


class ListingPhotoView(APIView):
    """The owner uploads a photo to their own listing."""

    permission_classes = [HasGymAccess]
    read_roles = (Role.OWNER,)
    write_roles = (Role.OWNER,)
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        upload = request.FILES.get("image")
        if upload is None:
            raise ValidationError({"image": "Choose an image file."})
        if upload.size > MAX_BYTES:
            raise ValidationError({"image": "The image must be 5 MB or smaller."})
        try:
            image = Image.open(upload)
            image_format = image.format
            width, height = image.size
            image.verify()
        except Exception:
            raise ValidationError({"image": "That file is not a valid image."})
        if image_format not in FORMATS:
            raise ValidationError({"image": "Use a PNG, JPG or WebP image."})
        if width * height > MAX_PIXELS:
            raise ValidationError({"image": "That image is too large."})
        upload.seek(0)

        with transaction.atomic():
            Listing.objects.get_or_create(gym=request.gym)
            # Lock the listing so two uploads at once cannot pass the limit.
            listing = Listing.objects.select_for_update().get(gym=request.gym)
            if listing.photos.count() >= MAX_PHOTOS:
                raise ValidationError({"image": f"You can add at most {MAX_PHOTOS} photos."})
            photo = ListingPhoto(
                gym=request.gym, listing=listing, is_cover=not listing.photos.exists()
            )
            photo.image.save(f"photo.{FORMATS[image_format]}", upload, save=False)
            photo.save()
        return Response(photo_payload(listing), status=201)


class ListingPhotoDetailView(APIView):
    """The owner sets the cover photo or removes a photo of their own listing."""

    permission_classes = [HasGymAccess]
    read_roles = (Role.OWNER,)
    write_roles = (Role.OWNER,)

    def _photo(self, request, pk):
        # Filtering by request.gym means another gym's photo id is simply a 404.
        return get_object_or_404(ListingPhoto, pk=pk, gym=request.gym)

    def patch(self, request, pk):
        if request.data.get("is_cover") is not True:
            raise ValidationError({"is_cover": "Send is_cover: true to make this the cover photo."})
        with transaction.atomic():
            photo = self._photo(request, pk)
            ListingPhoto.objects.filter(listing=photo.listing, is_cover=True).update(is_cover=False)
            photo.is_cover = True
            photo.save(update_fields=["is_cover"])
        return Response(photo_payload(photo.listing))

    def delete(self, request, pk):
        with transaction.atomic():
            photo = self._photo(request, pk)
            listing, was_cover = photo.listing, photo.is_cover
            photo.image.delete(save=False)
            photo.delete()
            if was_cover:
                # Never leave a listing without a cover while it still has photos.
                nxt = listing.photos.first()
                if nxt:
                    nxt.is_cover = True
                    nxt.save(update_fields=["is_cover"])
        return Response(photo_payload(listing))