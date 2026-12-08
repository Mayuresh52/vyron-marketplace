from types import SimpleNamespace

from django.test import TestCase

from accounts.models import User
from attendance.views import AttendanceViewSet
from memberships.views import MembershipPlanViewSet, SubscriptionViewSet
from payments.views import PaymentViewSet
from workouts.views import MemberWorkoutPlanViewSet, WorkoutPlanViewSet

from .models import Gym, GymMembership
from .tenancy import HasGymAccess


class SwitchCheckTests(TestCase):
    def setUp(self):
        self.gym = Gym.objects.create(name="Switch Gym")
        self.count = 0

    def allowed(self, role, method="POST", **view_attrs):
        self.count += 1
        user = User.objects.create_user(
            email=f"switch{self.count}@example.com",
            password="Pass-12345-xyz",
            full_name="Switch User",
        )
        GymMembership.objects.create(user=user, gym=self.gym, role=role)
        request = SimpleNamespace(user=user, method=method)
        return HasGymAccess().has_permission(request, SimpleNamespace(**view_attrs))

    def give(self, role, **switches):
        self.gym.role_permissions = {role: switches}
        self.gym.save()

    def test_defaults(self):
        self.assertTrue(self.allowed("receptionist", write_perm="collect_payments"))
        self.assertFalse(self.allowed("receptionist", write_perm="void_payments"))
        self.assertFalse(self.allowed("trainer", write_perm="check_in"))
        self.assertTrue(self.allowed("trainer", write_perm="build_workouts"))

    def test_owner_is_always_allowed(self):
        self.assertTrue(self.allowed("owner", write_perm="void_payments"))

    def test_owner_can_grant_and_remove(self):
        self.give("receptionist", void_payments=True, collect_payments=False)
        self.assertTrue(self.allowed("receptionist", write_perm="void_payments"))
        self.assertFalse(self.allowed("receptionist", write_perm="collect_payments"))

    def test_any_of_several_switches(self):
        perms = ("manage_plans", "add_members")
        self.assertTrue(self.allowed("receptionist", read_perm=perms, method="GET"))
        self.assertFalse(self.allowed("trainer", read_perm=perms, method="GET"))

    def test_action_switch_wins_over_method_switch(self):
        view = dict(
            write_perm="collect_payments",
            perm_by_action={"void": "void_payments"},
        )
        self.assertTrue(self.allowed("receptionist", action="create", **view))
        self.assertFalse(self.allowed("receptionist", action="void", **view))
        self.give("receptionist", void_payments=True)
        self.assertTrue(self.allowed("receptionist", action="void", **view))

    def test_real_views_use_switches(self):
        self.assertEqual(PaymentViewSet.perm_by_action["void"], "void_payments")
        self.assertEqual(SubscriptionViewSet.perm_by_action["cancel"], "void_payments")
        self.assertEqual(AttendanceViewSet.read_perm, "check_in")
        self.assertEqual(WorkoutPlanViewSet.write_perm, "build_workouts")
        self.assertEqual(MemberWorkoutPlanViewSet.write_perm, "build_workouts")
        for view in (PaymentViewSet, SubscriptionViewSet, MembershipPlanViewSet, AttendanceViewSet):
            self.assertIsNone(getattr(view, "write_roles", None))
