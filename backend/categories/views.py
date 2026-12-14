from rest_framework.viewsets import ModelViewSet
from .models import Category
from .serializers import CategorySerializer

from categories.permissions import IsAdminOrReadOnly


class CategoryViewSet(ModelViewSet):

    queryset = Category.objects.all()

    serializer_class = CategorySerializer

    permission_classes = [IsAdminOrReadOnly]

