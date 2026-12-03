from django.urls import path

from .views import (
    AttendanceReportView,
    MemberStatsView,
    RenewalReportView,
    RevenueReportView,
)

urlpatterns = [
    path("reports/revenue/", RevenueReportView.as_view(), name="report-revenue"),
    path("reports/attendance/", AttendanceReportView.as_view(), name="report-attendance"),
    path("reports/renewals/", RenewalReportView.as_view(), name="report-renewals"),
    path("reports/members/", MemberStatsView.as_view(), name="report-members"),
]