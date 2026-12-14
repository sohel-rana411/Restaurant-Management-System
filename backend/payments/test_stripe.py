import hashlib
import hmac
import json
import time
from decimal import Decimal
from unittest import mock

import requests
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import User
from orders.models import Order
from payments.models import Payment

STRIPE_SETTINGS = dict(
    PAYMENT_GATEWAY="stripe",
    STRIPE_SECRET_KEY="sk_test_123",
    STRIPE_WEBHOOK_SECRET="whsec_test_123",
    STRIPE_CURRENCY="usd",
    STRIPE_BDT_PER_UNIT="120",
    BACKEND_URL="https://demo-1234.ngrok-free.app",
)
POST = "payments.stripe_gateway.requests.post"
GET = "payments.stripe_gateway.requests.get"


def fake_response(data, status_code=200):
    response = mock.Mock(status_code=status_code)
    response.json.return_value = data
    return response


def signed_header(payload, secret="whsec_test_123", at=None):
    stamp = str(int(time.time() if at is None else at))
    signature = hmac.new(secret.encode(), f"{stamp}.".encode() + payload, hashlib.sha256).hexdigest()
    return f"t={stamp},v1={signature}"


@override_settings(**STRIPE_SETTINGS)
class StripeFlowTests(TestCase):

    def setUp(self):
        self.customer = User.objects.create_user(
            email="stripe@example.com", password="StrongPass123", role="CUSTOMER", phone="01712345678",
        )
        self.order = Order.objects.create(
            customer=self.customer, total_amount=Decimal("500.00"), order_type="TAKEAWAY",
        )
        self.client = APIClient()
        self.client.force_authenticate(self.customer)

    def session_for(self, payment, **overrides):
        data = {
            "id": "cs_test_1",
            "object": "checkout.session",
            "status": "complete",
            "payment_status": "paid",
            "client_reference_id": payment.transaction_id,
            "currency": "usd",
            "amount_total": 417,
            "payment_intent": "pi_test_1",
            "url": "https://checkout.stripe.com/c/pay/cs_test_1",
        }
        data.update(overrides)
        return data

    def start(self):
        created = fake_response({"id": "cs_test_1", "url": "https://checkout.stripe.com/c/pay/cs_test_1"})
        with mock.patch(POST, return_value=created) as post:
            resp = self.client.post("/api/payments/create/", {"order_id": self.order.id}, format="json")
        self.assertEqual(resp.status_code, 200, resp.content)
        return Payment.objects.get(order=self.order), post, resp

    def return_from_stripe(self, session_id="cs_test_1"):
        return APIClient().get(
            "/api/payments/stripe/success/",
            {"order_id": self.order.id, "session_id": session_id},
        )

    def webhook(self, event, header=None):
        body = json.dumps(event).encode()
        return APIClient().post(
            "/api/payments/stripe/webhook/",
            data=body,
            content_type="application/json",
            HTTP_STRIPE_SIGNATURE=header or signed_header(body),
        )

    # starting a checkout ---------------------------------------------------
    def test_checkout_uses_converted_cents_and_return_urls(self):
        payment, post, resp = self.start()
        data = post.call_args.kwargs["data"]
        self.assertEqual(data["line_items[0][price_data][unit_amount]"], 417)  # 500 / 120 = 4.17
        self.assertEqual(data["line_items[0][price_data][currency]"], "usd")
        self.assertTrue(data["success_url"].startswith(
            "https://demo-1234.ngrok-free.app/api/payments/stripe/success/?order_id="))
        self.assertIn("session_id={CHECKOUT_SESSION_ID}", data["success_url"])
        self.assertEqual(data["cancel_url"],
            f"https://demo-1234.ngrok-free.app/api/payments/stripe/cancel/?order_id={self.order.id}")
        self.assertEqual(resp.json()["gateway_url"], "https://checkout.stripe.com/c/pay/cs_test_1")
        payment.refresh_from_db()
        self.assertEqual(payment.session_key, "cs_test_1")

    def test_missing_secret_key_fails_cleanly(self):
        with self.settings(STRIPE_SECRET_KEY=""):
            resp = self.client.post("/api/payments/create/", {"order_id": self.order.id}, format="json")
        self.assertEqual(resp.status_code, 502)
        self.assertEqual(Payment.objects.get().status, "FAILED")

    def test_stripe_error_message_is_reported(self):
        refusal = fake_response({"error": {"message": "Invalid currency"}}, status_code=400)
        with mock.patch(POST, return_value=refusal):
            resp = self.client.post("/api/payments/create/", {"order_id": self.order.id}, format="json")
        self.assertEqual(resp.status_code, 502)
        self.assertEqual(Payment.objects.get().status, "FAILED")

    def test_gateway_info_offers_card_only(self):
        resp = APIClient().get("/api/payments/gateway/")
        self.assertEqual(resp.json(), {"gateway": "stripe", "online_methods": ["CARD"]})

    # returning from Stripe ----------------------------------------------------
    def test_paid_session_on_return_marks_payment_paid(self):
        payment, _, _ = self.start()
        with mock.patch(GET, return_value=fake_response(self.session_for(payment))):
            resp = self.return_from_stripe()
        self.assertEqual(resp.status_code, 302)
        self.assertIn("/payment/success", resp["Location"])
        payment.refresh_from_db()
        self.order.refresh_from_db()
        self.assertEqual(payment.status, "PAID")
        self.assertEqual(payment.method, "CARD")
        self.assertEqual(payment.gateway_transaction_id, "pi_test_1")
        self.assertEqual(payment.payment_channel, "Stripe")
        self.assertEqual(self.order.status, "CONFIRMED")

    def test_amount_mismatch_on_return_marks_failed(self):
        payment, _, _ = self.start()
        with mock.patch(GET, return_value=fake_response(self.session_for(payment, amount_total=999))):
            resp = self.return_from_stripe()
        self.assertIn("/payment/failed", resp["Location"])
        payment.refresh_from_db()
        self.assertEqual(payment.status, "FAILED")

    def test_stripe_unreachable_on_return_waits_for_the_webhook(self):
        payment, _, _ = self.start()
        with mock.patch(GET, side_effect=requests.ConnectionError("down")):
            resp = self.return_from_stripe()
        self.assertIn("/payment/success", resp["Location"])
        payment.refresh_from_db()
        self.assertEqual(payment.status, "PENDING")

        event = {"id": "evt_1", "type": "checkout.session.completed", "data": {"object": self.session_for(payment)}}
        self.assertEqual(self.webhook(event).status_code, 200)
        payment.refresh_from_db()
        self.assertEqual(payment.status, "PAID")

    def test_cancel_marks_the_pending_attempt_cancelled(self):
        payment, _, _ = self.start()
        resp = APIClient().get("/api/payments/stripe/cancel/", {"order_id": self.order.id})
        self.assertIn("/payment/failed", resp["Location"])
        payment.refresh_from_db()
        self.order.refresh_from_db()
        self.assertEqual(payment.status, "CANCELLED")
        self.assertEqual(self.order.status, "PENDING")

    # webhook ------------------------------------------------------------
    def test_completed_webhook_marks_paid_once(self):
        payment, _, _ = self.start()
        event = {"id": "evt_2", "type": "checkout.session.completed", "data": {"object": self.session_for(payment)}}
        self.assertEqual(self.webhook(event).status_code, 200)
        self.assertEqual(self.webhook(event).status_code, 200)  # Stripe retries; must be harmless
        payment.refresh_from_db()
        self.assertEqual(payment.status, "PAID")
        self.assertEqual(Payment.objects.filter(status="PAID").count(), 1)

    def test_webhook_with_wrong_secret_is_rejected(self):
        payment, _, _ = self.start()
        event = {"id": "evt_3", "type": "checkout.session.completed", "data": {"object": self.session_for(payment)}}
        body = json.dumps(event).encode()
        resp = self.webhook(event, header=signed_header(body, secret="whsec_attacker"))
        self.assertEqual(resp.status_code, 400)
        payment.refresh_from_db()
        self.assertEqual(payment.status, "PENDING")

    def test_webhook_older_than_the_tolerance_is_rejected(self):
        payment, _, _ = self.start()
        event = {"id": "evt_4", "type": "checkout.session.completed", "data": {"object": self.session_for(payment)}}
        body = json.dumps(event).encode()
        old = self.webhook(event, header=signed_header(body, at=time.time() - 3600))
        self.assertEqual(old.status_code, 400)

    def test_expired_session_cancels_the_attempt(self):
        payment, _, _ = self.start()
        event = {"id": "evt_5", "type": "checkout.session.expired", "data": {"object": self.session_for(payment, status="expired")}}
        self.assertEqual(self.webhook(event).status_code, 200)
        payment.refresh_from_db()
        self.assertEqual(payment.status, "CANCELLED")
