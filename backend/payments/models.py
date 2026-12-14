
from django.db import models
from orders.models import Order


class Payment(models.Model):

    PAYMENT_STATUS = (
        ("PENDING", "Pending"),
        ("PAID", "Paid"),
        ("FAILED", "Failed"),
        ("CANCELLED", "Cancelled"),
    )

    order = models.ForeignKey(
        Order,
        on_delete=models.PROTECT,
        related_name="payments"
    )

    amount = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    method = models.CharField(
        max_length=20,
        default="SSLCOMMERZ"
    )

    status = models.CharField(
        max_length=20,
        choices=PAYMENT_STATUS,
        default="PENDING"
    )

    transaction_id = models.CharField(
        max_length=100,
        unique=True
    )

    gateway_transaction_id = models.CharField(
        max_length=100,
        blank=True,
        null=True
    )

    session_key = models.CharField(
        max_length=100,
        blank=True,
        null=True
    )

    payment_channel = models.CharField(
        max_length=100,
        blank=True,
        null=True
    )

    gateway_response = models.JSONField(
        default=dict,
        blank=True
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    def __str__(self):
        return f"Payment #{self.id} - {self.status}"

    class Meta:
        ordering = ["-created_at"]
