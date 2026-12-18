from django.test import TestCase
from rest_framework.test import APIClient

from memberships.models import MembershipPlan
from reports.tests import make_gym, make_user

PLANS = "/api/plans/"
BODY = {"name": "Monthly", "duration_days": 30, "price": "1000.00"}


class PlanPublicSwitchTests(TestCase):
    def setUp(self):
        self.gym_a = make_gym("Gym A")
        self.gym_b = make_gym("Gym B")
        self.owner_a = make_user("owner-a@example.com", self.gym_a, "owner")
        self.owner_b = make_user("owner-b@example.com", self.gym_b, "owner")
        self.client = APIClient()
        self.client.force_login(self.owner_a)

    def test_new_plan_is_private_by_default(self):
        response = self.client.post(PLANS, BODY, format="json")
        self.assertEqual(response.status_code, 201, response.content)
        self.assertFalse(response.json()["is_public"])

    def test_owner_can_publish_and_hide_a_plan(self):
        plan_id = self.client.post(PLANS, BODY, format="json").json()["id"]
        on = self.client.patch(f"{PLANS}{plan_id}/", {"is_public": True}, format="json")
        self.assertEqual(on.status_code, 200, on.content)
        self.assertTrue(MembershipPlan.objects.get(pk=plan_id).is_public)
        self.client.patch(f"{PLANS}{plan_id}/", {"is_public": False}, format="json")
        self.assertFalse(MembershipPlan.objects.get(pk=plan_id).is_public)

    def test_receptionist_cannot_publish_a_plan(self):
        plan_id = self.client.post(PLANS, BODY, format="json").json()["id"]
        self.client.force_login(make_user("desk@example.com", self.gym_a, "receptionist"))
        response = self.client.patch(f"{PLANS}{plan_id}/", {"is_public": True}, format="json")
        self.assertIn(response.status_code, (400, 403))
        self.assertFalse(MembershipPlan.objects.get(pk=plan_id).is_public)

    def test_receptionist_cannot_create_a_public_plan(self):
        self.client.force_login(make_user("desk@example.com", self.gym_a, "receptionist"))
        response = self.client.post(PLANS, {**BODY, "is_public": True}, format="json")
        self.assertIn(response.status_code, (400, 403))
        self.assertFalse(MembershipPlan.objects.filter(is_public=True).exists())

    def test_owner_a_cannot_publish_gym_bs_plan(self):
        client_b = APIClient()
        client_b.force_login(self.owner_b)
        plan_id = client_b.post(PLANS, BODY, format="json").json()["id"]
        response = self.client.patch(f"{PLANS}{plan_id}/", {"is_public": True}, format="json")
        self.assertEqual(response.status_code, 404)
        self.assertFalse(MembershipPlan.objects.get(pk=plan_id).is_public)