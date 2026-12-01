from rest_framework.routers import DefaultRouter

from .views import MembershipPlanViewSet

router = DefaultRouter()
router.register("plans", MembershipPlanViewSet, basename="plan")

urlpatterns = router.urls