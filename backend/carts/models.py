from django.db import models
from django.conf import settings
from django.core.validators import MinValueValidator
from foods.models import FoodItem


class Cart(models.Model):

    customer = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='cart'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def get_total_price(self):
        return sum(
            item.get_cost()
            for item in self.items.all()
        )

    def get_total_item(self):

        return sum(
            item.quantity
            for item in self.items.all())

    def __str__(self):
        return f"{self.customer.email}'s Cart"


class CartItem(models.Model):

    cart = models.ForeignKey(
        Cart,
        on_delete=models.CASCADE,
        related_name='items'
    )
    food = models.ForeignKey(FoodItem,on_delete=models.PROTECT,related_name='cart_items')
    quantity = models.PositiveIntegerField(default=1,validators=[MinValueValidator(1)])
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def get_cost(self):
        return self.food.price * self.quantity
    
    class Meta:
        unique_together = ('cart', 'food')

    def __str__(self):
        return f"{self.food.name} x {self.quantity}"

