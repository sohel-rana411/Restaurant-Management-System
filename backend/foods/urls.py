from rest_framework.routers import DefaultRouter
from .views import FoodItemViewSet, FoodImageViewSet


router = DefaultRouter()

router.register('foods', FoodItemViewSet,basename='food')
router.register('food-images',FoodImageViewSet,basename='food-image')

urlpatterns = router.urls
