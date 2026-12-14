"""SSLCommerz integration: every call to the gateway, and every decision about a payment's state."""
import logging
import re
from decimal import Decimal, InvalidOperation

import requests
from django.conf import settings
from django.db import transaction
from django.urls import reverse

from orders.models import Order
from .models import Payment

logger = logging.getLogger(__name__)

CURRENCY = "BDT"
REQUEST_TIMEOUT = 30  # seconds
MOBILE_WALLET_WORDS = ("bkash", "nagad", "rocket", "upay", "mcash", "mobile")


class GatewayError(Exception):
    """SSLCommerz could not be reached, or answered with something we cannot read."""


def frontend_url(path, order_id=None):
    url = f"{settings.FRONTEND_URL.rstrip('/')}{path}"
    return f"{url}?order_id={order_id}" if order_id else url


def callback_urls(request):
    """Addresses SSLCommerz calls back. BACKEND_URL (ngrok in development) wins over the request host."""
    base = (getattr(settings, "BACKEND_URL", "") or request.build_absolute_uri("/")).rstrip("/")
    return {
        "success_url": base + reverse("payments:success"),
        "fail_url": base + reverse("payments:fail"),
        "cancel_url": base + reverse("payments:cancel"),
        "ipn_url": base + reverse("payments:ipn"),
    }


def _gateway_url(path):
    return f"{settings.SSLCOMMERZ_BASE_URL}{path}"


def _post(url, data):
    try:
        response = requests.post(url, data=data, timeout=REQUEST_TIMEOUT)
        response.raise_for_status()
        return response.json()
    except (requests.RequestException, ValueError) as exc:
        raise GatewayError(str(exc)) from exc


def _get(url, params):
    try:
        response = requests.get(url, params=params, timeout=REQUEST_TIMEOUT)
        response.raise_for_status()
        return response.json()
    except (requests.RequestException, ValueError) as exc:
        raise GatewayError(str(exc)) from exc


def create_session(payment, user, order, urls):
    """Asks SSLCommerz for a payment page. Returns the raw gateway answer."""
    payload = {
        "store_id": settings.SSLCOMMERZ_STORE_ID,
        "store_passwd": settings.SSLCOMMERZ_STORE_PASSWORD,
        "total_amount": str(payment.amount),
        "currency": CURRENCY,
        "tran_id": payment.transaction_id,
        **urls,
        "cus_name": user.get_full_name() or user.email,
        "cus_email": user.email,
        "cus_phone": user.phone,
        "cus_add1": "Dhaka",
        "cus_city": "Dhaka",
        "cus_postcode": "1000",
        "cus_country": "Bangladesh",
        "shipping_method": "NO",
        "product_name": f"Restaurant Order #{order.id}",
        "product_category": "Food",
        "product_profile": "general",
    }
    return _post(_gateway_url("/gwprocess/v4/api.php"), payload)


def validate_transaction(val_id):
    """Asks SSLCommerz to confirm a payment. Never trust the browser's callback on its own."""
    return _get(
        _gateway_url("/validator/api/validationserverAPI.php"),
        {
            "val_id": val_id,
            "store_id": settings.SSLCOMMERZ_STORE_ID,
            "store_passwd": settings.SSLCOMMERZ_STORE_PASSWORD,
            "format": "json",
        },
    )


def check_validation(payment, validation):
    """Returns (ok, reason). Checks the gateway answer against what we charged."""
    if validation.get("status") not in ("VALID", "VALIDATED"):
        return False, f"gateway status {validation.get('status')}"
    if validation.get("tran_id") != payment.transaction_id:
        return False, "transaction id mismatch"
    if validation.get("currency") != CURRENCY:
        return False, "currency mismatch"

    store = validation.get("store_id")
    if store and str(store) != str(settings.SSLCOMMERZ_STORE_ID):
        return False, "payment belongs to another store"

    try:
        paid = Decimal(str(validation.get("amount", "0")))
    except (InvalidOperation, ValueError):
        return False, "unreadable amount"
    if paid != payment.amount:
        return False, f"amount mismatch (paid {paid}, expected {payment.amount})"

    if str(validation.get("risk_level", "0")) == "1":
        return False, "flagged as high risk by the gateway"

    return True, ""


def method_for_channel(card_type):
    """Turns SSLCommerz's card_type (e.g. 'VISA-Dutch Bangla', 'bKash-bKash') into our method name."""
    text = (card_type or "").lower()
    if not text:
        return "SSLCOMMERZ"
    if any(word in text for word in MOBILE_WALLET_WORDS):
        return "MOBILE_BANKING"
    return "CARD"


def mark_paid(payment_id, validation, *, method=None, gateway_ref=None, channel=None):
    """Records a verified payment and confirms the order. Safe to call more than once."""
    with transaction.atomic():
        payment = Payment.objects.select_for_update().get(pk=payment_id)
        if payment.status == "PAID":
            return payment

        order = Order.objects.select_for_update().get(pk=payment.order_id)
        response = dict(payment.gateway_response or {})
        response["validation"] = validation

        payment.status = "PAID"
        payment.method = method or method_for_channel(validation.get("card_type"))
        payment.gateway_transaction_id = (
            gateway_ref or validation.get("bank_tran_id") or payment.gateway_transaction_id or ""
        )
        payment.payment_channel = channel or validation.get("card_type") or ""

        if order.status == "CANCELLED":
            # The customer has paid for an order we already cancelled: money must go back.
            response["refund_required"] = True
            logger.error(
                "Payment %s was verified for cancelled order %s. Refund required.",
                payment.transaction_id, order.id,
            )

        payment.gateway_response = response
        payment.save()

        if order.status == "PENDING":
            order.status = "CONFIRMED"
            order.save(update_fields=["status", "updated_at"])
        return payment


def mark_failed(payment_id, status, reason=""):
    """Records a failed or cancelled attempt. A paid payment is never downgraded."""
    with transaction.atomic():
        payment = Payment.objects.select_for_update().get(pk=payment_id)
        if payment.status == "PAID":
            return payment
        payment.status = status
        if reason:
            payment.gateway_response = {**(payment.gateway_response or {}), "failure_reason": reason}
        payment.save()
        return payment


def backend_base(request):
    """Public backend address. BACKEND_URL (ngrok) wins over the request host."""
    return (getattr(settings, "BACKEND_URL", "") or request.build_absolute_uri("/")).rstrip("/")


def frontend_base():
    return settings.FRONTEND_URL.rstrip("/")
