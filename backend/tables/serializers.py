
from rest_framework import serializers
from .models import RestaurantTable


class RestaurantTableSerializer(serializers.ModelSerializer):

    class Meta:
        model = RestaurantTable

        fields = ['id','table_number','seating_capacity','status','created_at','updated_at',]

        read_only_fields = ['id','created_at','updated_at',]
