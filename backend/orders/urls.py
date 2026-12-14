from django.urls import path
from .views import (
    PlaceOrderView,
    OrderListView,
    OrderDetailView,
    UpdateOrderStatusView,
    CancelOrderView,
)

urlpatterns = [
    path('orders/place/', PlaceOrderView.as_view(), name='place-order'),
    path('orders/', OrderListView.as_view(), name='order-list'),
    path('orders/<int:pk>/', OrderDetailView.as_view(), name='order-detail'),
    path('orders/<int:pk>/status/',
        UpdateOrderStatusView.as_view(),
        name='update-order-status'
    ),
    path('orders/<int:pk>/cancel/',
        CancelOrderView.as_view(),
        name='cancel-order'
    ),
]