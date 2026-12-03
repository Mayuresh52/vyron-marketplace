from datetime import timedelta
from decimal import Decimal

from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import User
from gyms.models import Gym, GymMembership, GymSettings
from gyms.timeutils import gym_today
from members.models import Member
from payments.models import Payment

PASSWORD = "Str0ng!Pass#2026"
URL = "/api/reports/revenue/"


def make_user(email, gym, role):
    user = User.objects.create_user(email=email, password=PASSWORD, full_name=email)
    GymMembership.objects.create(user=user, gym=gym, role=role)
    return user


def make_gym(name):
    gym = Gym.objects.create(name=name)
    GymSettings.objects.create(gym=gym)
    return gym


class RevenueReportTests(TestCase):
    def setUp(self):
        self.gym_a = make_gym("Gym A")
        self.gym_b = make_gym("Gym B")
        self.owner_a = make_user("owner-a@example.com", self.gym_a, "owner")
        self.owner_b = make_user("owner-b@example.com", self.gym_b, "owner")
        self.member_a = Member.objects.create(
            gym=self.gym_a, full_name="Rahul", phone="9876543210"
        )
        self.member_b = Member.objects.create(
            gym=self.gym_b, full_name="Bmember", phone="9000000001"
        )
        self.today = gym_today(self.gym_a)
        self.client = APIClient()
        self.client.force_login(self.owner_a)

    def day(self, offset):
        return self.today + timedelta(days=offset)

    def pay(self, amount, method="cash", offset=0, void=False, gym=None, member=None):
        gym = gym or self.gym_a
        return Payment.objects.create(
            gym=gym,
            member=member or (self.member_a if gym == self.gym_a else self.member_b),
            amount=amount,
            method=method,
            paid_on=self.day(offset),
            is_void=void,
        )

    def get(self, **params):
        return self.client.get(URL, params)

    def test_totals_exclude_void_payments(self):
        self.pay("1000.00")
        self.pay("500.00", method="upi")
        self.pay("9999.00", void=True)
        body = self.get(
            date_from=self.day(0).isoformat(), date_to=self.day(0).isoformat()
        ).json()
        self.assertEqual(Decimal(body["total"]), Decimal("1500.00"))
        self.assertEqual(body["count"], 2)

    def test_by_method(self):
        self.pay("1000.00", method="cash")
        self.pay("200.00", method="cash")
        self.pay("500.00", method="upi")
        body = self.get(
            date_from=self.day(0).isoformat(), date_to=self.day(0).isoformat()
        ).json()
        totals = {r["method"]: Decimal(r["total"]) for r in body["by_method"]}
        self.assertEqual(totals, {"cash": Decimal("1200.00"), "upi": Decimal("500.00")})

    def test_group_by_day(self):
        self.pay("100.00", offset=-1)
        self.pay("200.00", offset=-1)
        self.pay("300.00", offset=0)
        body = self.get(
            date_from=self.day(-1).isoformat(), date_to=self.day(0).isoformat()
        ).json()
        periods = {r["period"]: Decimal(r["total"]) for r in body["by_period"]}
        self.assertEqual(
            periods,
            {
                self.day(-1).isoformat(): Decimal("300.00"),
                self.day(0).isoformat(): Decimal("300.00"),
            },
        )

    def test_group_by_month_and_week_start_on_first_day(self):
        self.pay("100.00")
        params = dict(date_from=self.day(0).isoformat(), date_to=self.day(0).isoformat())
        month = self.get(group="month", **params).json()["by_period"]
        self.assertEqual(month[0]["period"], self.today.replace(day=1).isoformat())
        week = self.get(group="week", **params).json()["by_period"]
        monday = self.today - timedelta(days=self.today.weekday())
        self.assertEqual(week[0]["period"], monday.isoformat())

    def test_date_filter_is_inclusive(self):
        self.pay("100.00", offset=-10)
        self.pay("200.00", offset=-5)
        self.pay("300.00", offset=0)
        body = self.get(
            date_from=self.day(-5).isoformat(), date_to=self.day(0).isoformat()
        ).json()
        self.assertEqual(Decimal(body["total"]), Decimal("500.00"))

    def test_default_range_is_this_month_to_today(self):
        body = self.get().json()
        self.assertEqual(body["date_from"], self.today.replace(day=1).isoformat())
        self.assertEqual(body["date_to"], self.today.isoformat())
        self.assertEqual(Decimal(body["total"]), Decimal("0"))
        self.assertEqual(body["by_period"], [])

    def test_bad_parameters_are_400(self):
        self.assertEqual(self.get(date_from="yesterday").status_code, 400)
        self.assertEqual(self.get(group="year").status_code, 400)
        self.assertEqual(
            self.get(
                date_from=self.day(0).isoformat(), date_to=self.day(-1).isoformat()
            ).status_code,
            400,
        )
        self.assertEqual(
            self.get(date_from="2000-01-01", date_to="2026-01-01").status_code, 400
        )

    def test_other_gyms_money_is_never_counted(self):
        self.pay("100.00")
        self.pay("7777.00", gym=self.gym_b)
        body = self.get(
            date_from=self.day(0).isoformat(), date_to=self.day(0).isoformat()
        ).json()
        self.assertEqual(Decimal(body["total"]), Decimal("100.00"))
        self.client.force_login(self.owner_b)
        body = self.get(
            date_from=self.day(0).isoformat(), date_to=self.day(0).isoformat()
        ).json()
        self.assertEqual(Decimal(body["total"]), Decimal("7777.00"))

    def test_only_owner_can_see_revenue(self):
        for role in ("receptionist", "trainer"):
            user = make_user(f"{role}@example.com", self.gym_a, role)
            self.client.force_login(user)
            self.assertEqual(self.get().status_code, 403, role)

    def test_anonymous_is_rejected(self):
        self.assertIn(APIClient().get(URL).status_code, (401, 403))

    def test_report_is_read_only(self):
        self.assertEqual(self.client.post(URL, {}, format="json").status_code, 405)