
from rest_framework.viewsets import ModelViewSet

from .models import FoodItem, FoodImage
from .serializers import (
    FoodItemSerializer,
    FoodImageSerializer
)

from categories.permissions import IsAdminOrReadOnly


class FoodItemViewSet(ModelViewSet):

    serializer_class = FoodItemSerializer
    permission_classes = [IsAdminOrReadOnly]

    def get_queryset(self):
        queryset = FoodItem.objects.select_related(
            'category'
        ).prefetch_related('images')

        if (
            self.request.user.is_authenticated
            and self.request.user.role in ['ADMIN', 'STAFF']
        ):
            return queryset

        return queryset.filter(
            is_available=True,
            category__is_active=True
        )



class FoodImageViewSet(ModelViewSet):

    serializer_class = FoodImageSerializer

    permission_classes = [IsAdminOrReadOnly]

    def get_queryset(self):

        queryset = FoodImage.objects.select_related('food','food__category')

        if (
            self.request.user.is_authenticated
            and self.request.user.role in ['ADMIN', 'STAFF']
        ):
            return queryset

        return queryset.filter(
            food__is_available=True,
            food__category__is_active=True
        )


