from rest_framework.routers import DefaultRouter
from .views import RestaurantTableViewSet


router = DefaultRouter()

router.register(
    'tables',
    RestaurantTableViewSet,
    basename='restaurant-table'
)

urlpatterns = router.urls
