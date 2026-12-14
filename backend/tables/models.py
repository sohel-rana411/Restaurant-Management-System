
from django.db import models
from django.core.validators import MinValueValidator


class RestaurantTable(models.Model):

    STATUS_CHOICES = (
        ('AVAILABLE', 'Available'),
        ('RESERVED', 'Reserved'),
        ('OCCUPIED', 'Occupied'),
    )

    table_number = models.CharField(
        max_length=20,
        unique=True
    )

    seating_capacity = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1)]
    )

    status = models.CharField(
        max_length=10,
        choices=STATUS_CHOICES,
        default='AVAILABLE'
        )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Table {self.table_number}"

    class Meta:
        ordering = ['table_number']
        verbose_name = 'Restaurant Table'
        verbose_name_plural = 'Restaurant Tables'
