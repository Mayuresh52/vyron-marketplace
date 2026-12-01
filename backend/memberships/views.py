from gyms.models import GymMembership
from gyms.tenancy import TenantModelViewSet

from .models import MembershipPlan
from .serializers import MembershipPlanSerializer

Role = GymMembership.Role


class MembershipPlanViewSet(TenantModelViewSet):
    queryset = MembershipPlan.objects.all()
    serializer_class = MembershipPlanSerializer
    read_roles = (Role.OWNER, Role.RECEPTIONIST)
    write_roles = (Role.OWNER,)