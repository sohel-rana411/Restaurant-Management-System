"""Stripe Checkout (sandbox or live). Calls the REST API directly, so no extra package is needed."""
import hashlib
import hmac
import logging
import time
from decimal import ROUND_HALF_UP, Decimal

import requests
from django.conf import settings
from django.urls import reverse

from .services import GatewayError

logger = logging.getLogger(__name__)

API_BASE = "https://api.stripe.com/v1"
REQUEST_TIMEOUT = 30  # seconds
SIGNATURE_TOLERANCE = 300  # seconds


def expected_minor_units(amount_bdt):
    """Converts a BDT amount into Stripe's smallest unit (cents) of STRIPE_CURRENCY."""
    rate = Decimal(str(settings.STRIPE_BDT_PER_UNIT))
    if rate <= 0:
        raise GatewayError("STRIPE_BDT_PER_UNIT must be greater than zero.")
    units = (Decimal(amount_bdt) / rate).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return int(units * 100)


def _auth_headers():
    if not settings.STRIPE_SECRET_KEY:
        raise GatewayError("STRIPE_SECRET_KEY is not set.")
    return {"Authorization": f"Bearer {settings.STRIPE_SECRET_KEY}"}


def _read(response):
    try:
        body = response.json()
    except ValueError as exc:
        raise GatewayError("Stripe returned an unreadable response.") from exc
    if response.status_code >= 400:
        message = (body.get("error") or {}).get("message") or f"HTTP {response.status_code}"
        raise GatewayError(f"Stripe error: {message}")
    return body


def _post(path, data):
    headers = _auth_headers()
    try:
        response = requests.post(f"{API_BASE}{path}", data=data, headers=headers, timeout=REQUEST_TIMEOUT)
    except requests.RequestException as exc:
        raise GatewayError(str(exc)) from exc
    return _read(response)


def _get(path):
    headers = _auth_headers()
    try:
        response = requests.get(f"{API_BASE}{path}", headers=headers, timeout=REQUEST_TIMEOUT)
    except requests.RequestException as exc:
        raise GatewayError(str(exc)) from exc
    return _read(response)


def create_checkout_session(payment, order, backend_base):
    """Creates a hosted Stripe Checkout page. Returns the session (its 'url' is where the customer pays)."""
    data = {
        "mode": "payment",
        "payment_method_types[0]": "card",
        "client_reference_id": payment.transaction_id,
        "customer_email": order.customer.email,
        "success_url": (
            f"{backend_base}{reverse('payments:stripe-success')}"
            f"?order_id={order.id}&session_id={{CHECKOUT_SESSION_ID}}"
        ),
        "cancel_url": f"{backend_base}{reverse('payments:stripe-cancel')}?order_id={order.id}",
        "line_items[0][quantity]": 1,
        "line_items[0][price_data][currency]": settings.STRIPE_CURRENCY,
        "line_items[0][price_data][unit_amount]": expected_minor_units(payment.amount),
        "line_items[0][price_data][product_data][name]": f"Restaurant Order #{order.id}",
        "metadata[payment_id]": payment.id,
        "metadata[order_id]": order.id,
    }
    return _post("/checkout/sessions", data)


def retrieve_session(session_id):
    """Asks Stripe directly about a session. We never trust the browser's redirect on its own."""
    return _get(f"/checkout/sessions/{session_id}")


def check_session(payment, session):
    """Returns (ok, reason) after comparing a Stripe session with what we charged."""
    if session.get("status") != "complete":
        return False, f"session status {session.get('status')}"
    if session.get("payment_status") != "paid":
        return False, f"payment status {session.get('payment_status')}"
    if session.get("client_reference_id") != payment.transaction_id:
        return False, "reference mismatch"
    if session.get("currency") != settings.STRIPE_CURRENCY:
        return False, "currency mismatch"
    if int(session.get("amount_total") or 0) != expected_minor_units(payment.amount):
        return False, "amount mismatch"
    return True, ""


def verify_signature(payload, header, secret, now=None):
    """Checks the Stripe-Signature header of a webhook (HMAC-SHA256 over 'timestamp.body')."""
    if not header or not secret:
        return False
    timestamp, signatures = None, []
    for part in header.split(","):
        key, _, value = part.strip().partition("=")
        if key == "t":
            timestamp = value
        elif key == "v1":
            signatures.append(value)
    if not timestamp or not signatures:
        return False
    try:
        current = int(time.time()) if now is None else now
        if abs(current - int(timestamp)) > SIGNATURE_TOLERANCE:
            return False
    except ValueError:
        return False
    signed = f"{timestamp}.".encode() + payload
    expected = hmac.new(secret.encode(), signed, hashlib.sha256).hexdigest()
    return any(hmac.compare_digest(expected, signature) for signature in signatures)
