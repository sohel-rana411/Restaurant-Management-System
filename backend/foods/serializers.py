from rest_framework import serializers
from .models import FoodItem, FoodImage


class FoodImageSerializer(serializers.ModelSerializer):

    class Meta:
        model = FoodImage
        fields = ['id','food','image','created_at',]
        read_only_fields = ['id','created_at',]





class FoodItemSerializer(serializers.ModelSerializer):

    images = FoodImageSerializer(many=True, read_only=True)
    category_name = serializers.CharField(source='category.name', read_only=True)

    class Meta:
        model = FoodItem
        fields = ['id','name','description','category','category_name','price','is_available','images','created_at','updated_at',]
        read_only_fields = ['id','created_at','updated_at',]

    def validate_category(self, value):

        if not value.is_active:
            raise serializers.ValidationError(
                "This category is not active."
            )

        return value
