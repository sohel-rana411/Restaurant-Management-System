from rest_framework import serializers
from .models import Cart, CartItem


class CartItemSerializer(serializers.ModelSerializer):

    food_name = serializers.CharField(source='food.name',read_only=True)

    food_price = serializers.DecimalField(
        source='food.price',
        max_digits=10,
        decimal_places=2,
        read_only=True
    )

    total_price = serializers.SerializerMethodField()

    class Meta:
        model = CartItem
        fields = ['id','food','food_name','food_price','quantity','total_price',]

    def get_total_price(self, obj):

        return obj.get_cost()


class CartSerializer(serializers.ModelSerializer):

    items = CartItemSerializer(many=True,read_only=True)

    total_price = serializers.SerializerMethodField()
    total_items = serializers.SerializerMethodField()

    class Meta:
        model = Cart
        fields = ['id','items','total_price','total_items','created_at','updated_at',]

    def get_total_price(self, obj):

        return obj.get_total_price()

    def get_total_items(self, obj):

        return obj.get_total_item()
