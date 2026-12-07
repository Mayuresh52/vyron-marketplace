from django.urls import path
from rest_framework.routers import DefaultRouter

from .pass_views import MemberPassView
from .views import MemberViewSet

router = DefaultRouter()
router.register("members", MemberViewSet, basename="member")

urlpatterns = [
    path("members/<int:member_id>/pass/", MemberPassView.as_view(), name="member-pass"),
] + router.urls