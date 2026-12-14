from django.urls import path

from .views import (
    InitiatePaymentView,
    PaymentSuccessView,
    PaymentFailView,
    PaymentCancelView,
    PaymentIPNView,
    CounterPaymentView,
    PaymentGatewayInfoView,
    StripeSuccessView,
    StripeCancelView,
    StripeWebhookView,
    PaymentListView,
    BillDetailView,
)

app_name = "payments"

urlpatterns = [
    path("create/", InitiatePaymentView.as_view(), name="payment-create"),
    path("success/", PaymentSuccessView.as_view(), name="success"),
    path("fail/", PaymentFailView.as_view(), name="fail"),
    path("cancel/", PaymentCancelView.as_view(), name="cancel"),
    path("ipn/", PaymentIPNView.as_view(), name="ipn"),
    path("offline/", CounterPaymentView.as_view(), name="payment-counter"),
    path("gateway/", PaymentGatewayInfoView.as_view(), name="payment-gateway"),
    path("stripe/success/", StripeSuccessView.as_view(), name="stripe-success"),
    path("stripe/cancel/", StripeCancelView.as_view(), name="stripe-cancel"),
    path("stripe/webhook/", StripeWebhookView.as_view(), name="stripe-webhook"),
    path("list/", PaymentListView.as_view(), name="payment-list"),
    path("bill/<int:pk>/", BillDetailView.as_view(), name="bill-detail"),
]
