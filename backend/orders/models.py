from django.db import models
from django.conf import settings
from django.core.validators import MinValueValidator
from decimal import Decimal

from foods.models import FoodItem
from tables.models import RestaurantTable


class Order(models.Model):

    ORDER_STATUS = (
        ('PENDING', 'Pending'),
        ('CONFIRMED', 'Confirmed'),
        ('PREPARING', 'Preparing'),
        ('READY', 'Ready'),
        ('COMPLETED', 'Completed'),
        ('CANCELLED', 'Cancelled'),
    )
    ORDER_TYPE = (
        ('DINE_IN', 'Dine In'),
        ('TAKEAWAY', 'Takeaway'),
    )
    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name='orders'
    )
    table = models.ForeignKey(
        RestaurantTable,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='orders'
    )
    order_type = models.CharField(max_length=20, choices=ORDER_TYPE, default='TAKEAWAY')

    status = models.CharField(max_length=20,choices=ORDER_STATUS,default='PENDING')

    total_amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal('0.00')
    )

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Order #{self.id} - {self.customer.email}"

    class Meta:
        ordering = ['-created_at']


class OrderItem(models.Model):

    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name='items'
    )

    food = models.ForeignKey(
        FoodItem,
        on_delete=models.PROTECT,
        related_name='order_items'
    )

    food_name = models.CharField(max_length=150)

    unit_price = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    quantity = models.PositiveIntegerField(validators=[MinValueValidator(1)])

    def get_cost(self):
        return self.unit_price * self.quantity

    def __str__(self):
        return f"{self.food_name} x {self.quantity}"
