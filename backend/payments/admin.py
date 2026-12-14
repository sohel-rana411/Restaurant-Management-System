from django.contrib import admin
from .models import Payment


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):

    list_display = ("id","order","amount","method","status","payment_channel","created_at",)
    list_filter = ("status", "method", "payment_channel")
    search_fields = ("transaction_id","gateway_transaction_id",)
    readonly_fields = ("transaction_id","gateway_transaction_id","session_key","gateway_response",)