from django.utils import timezone
from django.utils.dateparse import parse_date
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from gyms.models import GymMembership
from gyms.pagination import StandardPagination
from gyms.tenancy import TenantModelViewSet

from .models import Payment
from .serializers import PaymentSerializer

Role = GymMembership.Role


class PaymentViewSet(TenantModelViewSet):
    queryset = Payment.objects.select_related("member")
    serializer_class = PaymentSerializer
    pagination_class = StandardPagination
    read_roles = (Role.OWNER, Role.RECEPTIONIST)
    write_roles = (Role.OWNER, Role.RECEPTIONIST)
    # Recorded and voided, never edited or deleted.
    http_method_names = ["get", "post", "head", "options"]

    def _date_param(self, name):
        raw = self.request.query_params.get(name)
        if not raw:
            return None
        try:
            value = parse_date(raw)
        except ValueError:
            value = None
        if value is None:
            # A wrong filter must fail loudly. Silently ignoring it would
            # show unfiltered money figures.
            raise ValidationError({name: "Use the format YYYY-MM-DD."})
        return value

    def get_queryset(self):
        queryset = super().get_queryset()  # already limited to request.gym
        params = self.request.query_params

        for param in ("member", "subscription"):
            value = params.get(param)
            if value and value.isdigit():
                queryset = queryset.filter(**{f"{param}_id": value})

        method = params.get("method")
        if method in Payment.Method.values:
            queryset = queryset.filter(method=method)

        date_from, date_to = self._date_param("date_from"), self._date_param("date_to")
        if date_from:
            queryset = queryset.filter(paid_on__gte=date_from)
        if date_to:
            queryset = queryset.filter(paid_on__lte=date_to)

        is_void = params.get("is_void")
        if is_void in ("true", "false"):
            queryset = queryset.filter(is_void=(is_void == "true"))
        return queryset

    def perform_create(self, serializer):
        serializer.save(gym=self.request.gym, received_by=self.request.user)

    @action(detail=True, methods=["post"])
    def void(self, request, pk=None):
        if request.membership.role != Role.OWNER:
            raise PermissionDenied("Only the gym owner can void a payment.")
        payment = self.get_object()  # other gyms' payments are 404 here

        reason = str(request.data.get("reason", "")).strip()
        if not reason:
            raise ValidationError({"reason": "A reason is required to void a payment."})
        if len(reason) > 255:
            raise ValidationError({"reason": "Keep the reason under 255 characters."})
        if payment.is_void:
            return Response(
                {"detail": "This payment is already void."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        payment.is_void = True
        payment.void_reason = reason
        payment.voided_at = timezone.now()
        payment.voided_by = request.user
        payment.save(
            update_fields=["is_void", "void_reason", "voided_at", "voided_by"]
        )
        return Response(self.get_serializer(payment).data)