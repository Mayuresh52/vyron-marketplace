from rest_framework.filters import SearchFilter
from rest_framework.pagination import PageNumberPagination

from gyms.models import GymMembership
from gyms.tenancy import TenantModelViewSet

from .models import Member
from .serializers import MemberSerializer

Role = GymMembership.Role


class MemberPagination(PageNumberPagination):
    page_size = 25
    page_size_query_param = "page_size"
    max_page_size = 100


class MemberViewSet(TenantModelViewSet):
    queryset = Member.objects.all()
    serializer_class = MemberSerializer
    pagination_class = MemberPagination
    filter_backends = [SearchFilter]
    search_fields = ["full_name", "phone", "email"]
    read_roles = (Role.OWNER, Role.RECEPTIONIST)
    write_roles = (Role.OWNER, Role.RECEPTIONIST)
    # No PUT and no DELETE: edit with PATCH, deactivate with is_active=false.
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        queryset = super().get_queryset()  # already filtered to request.gym
        is_active = self.request.query_params.get("is_active")
        if is_active in ("true", "false"):
            queryset = queryset.filter(is_active=(is_active == "true"))
        return queryset

    def perform_create(self, serializer):
        serializer.save(gym=self.request.gym, created_by=self.request.user)