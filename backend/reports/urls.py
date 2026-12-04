from django.urls import path

from .views import (
    AttendanceReportView,
    MemberListView,
    MemberStatsView,
    RenewalReportView,
    RevenueReportView,
    PlanDetailReportView,
)

urlpatterns = [
    path("reports/revenue/", RevenueReportView.as_view(), name="report-revenue"),
    path("reports/attendance/", AttendanceReportView.as_view(), name="report-attendance"),
    path("reports/renewals/", RenewalReportView.as_view(), name="report-renewals"),
    path("reports/members/", MemberStatsView.as_view(), name="report-members"),
    path("reports/member-list/", MemberListView.as_view(), name="report-member-list"),
    path("reports/plans/<int:plan_id>/", PlanDetailReportView.as_view(), name="report-plan-detail"),
]