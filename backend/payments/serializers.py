from rest_framework import serializers

from .models import Payment


class PaymentSerializer(serializers.ModelSerializer):

    order_id = serializers.IntegerField(source="order.id", read_only=True)
    refund_required = serializers.SerializerMethodField()

    def get_refund_required(self, obj):
        return bool((obj.gateway_response or {}).get("refund_required"))

    class Meta:
        model = Payment
        fields = [
            "id", "order_id", "amount", "method", "status", "transaction_id",
            "gateway_transaction_id", "payment_channel", "refund_required",
            "created_at", "updated_at",
        ]
        read_only_fields = fields
