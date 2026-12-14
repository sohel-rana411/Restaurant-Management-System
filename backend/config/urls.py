
from django.contrib import admin
from django.urls import path,include
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/auth/', include('accounts.urls')),
    path('api/', include('categories.urls')),
    path('api/', include('foods.urls')),
    path('api/', include('tables.urls')),
    path('api/', include('carts.urls')),
    path('api/', include('orders.urls')),
    path("api/payments/", include("payments.urls")),
    path("api/dashboard/",include("dashboard.urls")),
    
]
if settings.DEBUG:
    urlpatterns += static(
        settings.MEDIA_URL,
        document_root=settings.MEDIA_ROOT
    )