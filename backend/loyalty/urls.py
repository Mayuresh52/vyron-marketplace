from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import LoyaltyConfigView, LoyaltyStatsView, RewardTierViewSet
from .coupon_views import MemberCouponsView

router = DefaultRouter()
router.register("reward-tiers", RewardTierViewSet, basename="reward-tier")

urlpatterns = [
    path("loyalty/config/", LoyaltyConfigView.as_view(), name="loyalty-config"),
    path("loyalty/stats/", LoyaltyStatsView.as_view(), name="loyalty-stats"),
    path("members/<int:member_id>/coupons/", MemberCouponsView.as_view(), name="member-coupons"),    
] + router.urls