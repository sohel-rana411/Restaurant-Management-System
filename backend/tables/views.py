from rest_framework.permissions import BasePermission, SAFE_METHODS
from rest_framework.viewsets import ModelViewSet

from .models import RestaurantTable
from .serializers import RestaurantTableSerializer


class IsAdminOrAuthenticatedReadOnly(BasePermission):
    """Any logged-in user can read; only ADMIN can create/update/delete."""

    def has_permission(self, request, view):
        user = request.user

        if not user.is_authenticated:
            return False

        if request.method in SAFE_METHODS:
            return True

        return user.role == 'ADMIN'


class RestaurantTableViewSet(ModelViewSet):

    serializer_class = RestaurantTableSerializer

    permission_classes = [IsAdminOrAuthenticatedReadOnly]

    def get_queryset(self):
        queryset = RestaurantTable.objects.all()

        # Customers only see tables they can actually book
        if self.request.user.role not in ['ADMIN', 'STAFF']:
            queryset = queryset.filter(status='AVAILABLE')

        return queryset
