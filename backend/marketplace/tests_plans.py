from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

from marketplace.tests_nearby import make_listing
from memberships.models import MembershipPlan

LIST = "/api/marketplace/public/listings/"


def make_plan(listing, name, days, price, public=True, active=True):
    return MembershipPlan.objects.create(
        gym=listing.gym, name=name, duration_days=days, price=price,
        is_public=public, is_active=active, bonus_cp=50,
    )


class PublicPlansTests(TestCase):
    def setUp(self):
        cache.clear()
        self.iron = make_listing("Iron Hub", "18.5300", "73.8600")
        make_plan(self.iron, "Monthly", 30, "1000.00")
        make_plan(self.iron, "Yearly", 365, "9000.00")
        make_plan(self.iron, "Weekly", 7, "400.00", public=False)   # owner did not publish
        make_plan(self.iron, "Old", 90, "200.00", active=False)     # no longer on sale
        self.client = APIClient()

    def card(self, listing):
        rows = self.client.get(LIST).json()["results"]
        return next(r for r in rows if r["code"] == listing.gym.code)

    def detail(self, listing):
        return self.client.get(f"{LIST}{listing.gym.code}/").json()

    def test_card_shows_cheapest_public_plan_with_its_length(self):
        self.assertEqual(
            self.card(self.iron)["plans_from"],
            {"price": "1000.00", "duration_days": 30},
        )

    def test_detail_lists_only_public_active_plans_shortest_first(self):
        plans = self.detail(self.iron)["plans"]
        self.assertEqual([p["name"] for p in plans], ["Monthly", "Yearly"])
        self.assertEqual(plans[1], {"name": "Yearly", "duration_days": 365, "price": "9000.00"})

    def test_plans_expose_only_name_length_and_price(self):
        for plan in self.detail(self.iron)["plans"]:
            self.assertEqual(set(plan), {"name", "duration_days", "price"})  # no id, no bonus CP

    def test_no_public_plans_means_null_and_empty(self):
        other = make_listing("Quiet Gym", "18.5400", "73.8700")
        make_plan(other, "Hidden", 30, "500.00", public=False)
        self.assertIsNone(self.card(other)["plans_from"])
        self.assertEqual(self.detail(other)["plans"], [])

    def test_clubs_and_turfs_never_show_gym_plans(self):
        turf = make_listing("Green Turf", "18.5500", "73.8800", org_type="turf")
        make_plan(turf, "Monthly", 30, "700.00")
        self.assertIsNone(self.card(turf)["plans_from"])
        self.assertEqual(self.detail(turf)["plans"], [])

    def test_one_gyms_plans_never_leak_into_another(self):
        other = make_listing("Other Gym", "18.5600", "73.8900")
        make_plan(other, "Other Plan", 30, "300.00")
        names = [p["name"] for p in self.detail(self.iron)["plans"]]
        self.assertNotIn("Other Plan", names)
        self.assertEqual(self.card(other)["plans_from"]["price"], "300.00")

    def test_private_listing_plans_are_not_reachable(self):
        hidden = make_listing("Hidden Gym", "18.5700", "73.9000", public=False)
        make_plan(hidden, "Secret", 30, "100.00")
        self.assertEqual(self.client.get(f"{LIST}{hidden.gym.code}/").status_code, 404)