from django.db import models

# Create your models here.
from django.core.validators import MinValueValidator
from django.db import models

from gyms.tenancy import TenantOwnedModel


class MembershipPlan(TenantOwnedModel):
    """A plan a gym sells to its members, e.g. Monthly or Quarterly."""

    name = models.CharField(max_length=100)
    duration_days = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    price = models.DecimalField(
        max_digits=10, decimal_places=2, validators=[MinValueValidator(0)]
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            # Plan names are unique inside one gym, not across all gyms.
            models.UniqueConstraint(
                fields=["gym", "name"], name="unique_plan_name_per_gym"
            ),
        ]

    def __str__(self):
        return f"{self.name} ({self.gym.name})"