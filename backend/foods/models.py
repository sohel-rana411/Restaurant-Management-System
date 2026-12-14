
from django.db import models
from django.core.validators import MinValueValidator
from categories.models import Category


class FoodItem(models.Model):

    name = models.CharField(max_length=150)
    description = models.TextField()
    category = models.ForeignKey(
        Category,
        on_delete=models.PROTECT,
        related_name='foods'
    )
    price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(0)]
    )
    is_available = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name

    class Meta:
        ordering = ['-created_at']


class FoodImage(models.Model):

    food = models.ForeignKey(
        FoodItem,
        on_delete=models.CASCADE,
        related_name='images'
    )

    image = models.ImageField(upload_to='foods/')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.food.name} Image"

