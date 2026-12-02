from rest_framework import serializers

from .models import MemberImport


class ImportSummarySerializer(serializers.ModelSerializer):
    created_by_name = serializers.SerializerMethodField()

    class Meta:
        model = MemberImport
        fields = [
            "id",
            "filename",
            "status",
            "total_rows",
            "valid_count",
            "invalid_count",
            "duplicate_count",
            "imported_count",
            "skipped_count",
            "created_by_name",
            "created_at",
            "confirmed_at",
        ]

    def get_created_by_name(self, obj):
        return obj.created_by.full_name if obj.created_by else None


class ImportDetailSerializer(ImportSummarySerializer):
    class Meta(ImportSummarySerializer.Meta):
        fields = ImportSummarySerializer.Meta.fields + ["rows"]