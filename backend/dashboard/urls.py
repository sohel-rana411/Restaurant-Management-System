
from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    AdminDashboardView,
    AdminUserManagementViewSet,
)

router = DefaultRouter()

router.register(
    "users",
    AdminUserManagementViewSet,
    basename="admin-users"
)

urlpatterns = [
    path("admin/", AdminDashboardView.as_view(), name="admin-dashboard"),
    path("", include(router.urls)),
]

