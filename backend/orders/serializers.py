from rest_framework import serializers
from .models import Order, OrderItem


class OrderItemSerializer(serializers.ModelSerializer):

    class Meta:
        model = OrderItem
        fields = [
            'id',
            'food',
            'food_name',
            'unit_price',
            'quantity',
            'get_cost',
        ]
        read_only_fields = fields

    get_cost = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        read_only=True
    )


class OrderSerializer(serializers.ModelSerializer):

    items = OrderItemSerializer(many=True, read_only=True)

    customer_email = serializers.EmailField(
        source='customer.email',
        read_only=True
    )

    class Meta:
        model = Order
        fields = ['id','customer_email','table','order_type','status','items',
                'total_amount','notes','created_at','updated_at',]

        read_only_fields = ['id','customer_email','status','items','total_amount'
                        ,'created_at','updated_at',]