from decimal import Decimal
from unittest import mock

import requests
from django.conf import settings
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import User
from orders.models import Order
from payments.models import Payment

VALIDATE = "payments.services.requests.get"
CREATE = "payments.services.requests.post"


def json_response(data, status_code=200):
    response = mock.Mock(status_code=status_code)
    response.json.return_value = data
    response.raise_for_status.return_value = None
    return response


def gateway_session():
    return json_response({
        "status": "SUCCESS",
        "sessionkey": "SESSION-1",
        "GatewayPageURL": "https://sandbox.sslcommerz.com/gateway/abc",
    })


class PaymentFlowTests(TestCase):

    def setUp(self):
        self.customer = User.objects.create_user(
            email="cust@example.com", password="StrongPass123",
            role="CUSTOMER", phone="01712345678",
        )
        self.staff = User.objects.create_user(
            email="staff@example.com", password="StrongPass123", role="STAFF",
        )
        self.order = Order.objects.create(
            customer=self.customer, total_amount=Decimal("500.00"), order_type="TAKEAWAY",
        )
        self.client = APIClient()
        self.client.force_authenticate(self.customer)

    # helpers ------------------------------------------------------------
    def start_payment(self):
        with mock.patch(CREATE, return_value=gateway_session()) as post:
            response = self.client.post(
                "/api/payments/create/", {"order_id": self.order.id}, format="json",
            )
        self.assertEqual(response.status_code, 200, response.content)
        return Payment.objects.get(order=self.order), post

    def validation(self, payment, **overrides):
        data = {
            "status": "VALID",
            "tran_id": payment.transaction_id,
            "currency": "BDT",
            "amount": "500.00",
            "risk_level": "0",
            "bank_tran_id": "BANK-1",
            "card_type": "VISA-Dutch Bangla",
            "store_id": settings.SSLCOMMERZ_STORE_ID,
        }
        data.update(overrides)
        return data

    def callback(self, outcome, payment, val_id="VAL-1"):
        path = {
            "SUCCESS": "/api/payments/success/",
            "FAILED": "/api/payments/fail/",
            "CANCELLED": "/api/payments/cancel/",
        }[outcome]
        body = {"tran_id": payment.transaction_id}
        if val_id:
            body["val_id"] = val_id
        return APIClient().post(path, body)

    # starting a payment -------------------------------------------------
    @override_settings(BACKEND_URL="https://demo-1234.ngrok-free.app")
    def test_callback_urls_use_the_public_backend_url(self):
        _, post = self.start_payment()
        sent = post.call_args.kwargs["data"]
        self.assertEqual(sent["success_url"], "https://demo-1234.ngrok-free.app/api/payments/success/")
        self.assertEqual(sent["fail_url"], "https://demo-1234.ngrok-free.app/api/payments/fail/")
        self.assertEqual(sent["cancel_url"], "https://demo-1234.ngrok-free.app/api/payments/cancel/")
        self.assertEqual(sent["ipn_url"], "https://demo-1234.ngrok-free.app/api/payments/ipn/")

    def test_customer_without_phone_cannot_start_a_payment(self):
        self.customer.phone = ""
        self.customer.save()
        response = self.client.post("/api/payments/create/", {"order_id": self.order.id}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertFalse(Payment.objects.exists())

    def test_gateway_refusal_marks_the_attempt_failed(self):
        refusal = json_response({"status": "FAILED", "failedreason": "Invalid store"})
        with mock.patch(CREATE, return_value=refusal):
            response = self.client.post("/api/payments/create/", {"order_id": self.order.id}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(Payment.objects.get().status, "FAILED")

    def test_unreachable_gateway_returns_502_and_marks_failed(self):
        with mock.patch(CREATE, side_effect=requests.ConnectionError("down")):
            response = self.client.post("/api/payments/create/", {"order_id": self.order.id}, format="json")
        self.assertEqual(response.status_code, 502)
        self.assertEqual(Payment.objects.get().status, "FAILED")

    # callbacks ----------------------------------------------------------
    def test_valid_success_callback_marks_paid_and_confirms_order(self):
        payment, _ = self.start_payment()
        with mock.patch(VALIDATE, return_value=json_response(self.validation(payment))):
            response = self.callback("SUCCESS", payment)
        self.assertEqual(response.status_code, 302)
        self.assertIn("/payment/success", response["Location"])
        payment.refresh_from_db()
        self.order.refresh_from_db()
        self.assertEqual(payment.status, "PAID")
        self.assertEqual(payment.method, "CARD")
        self.assertEqual(payment.gateway_transaction_id, "BANK-1")
        self.assertEqual(self.order.status, "CONFIRMED")

    def test_mobile_wallet_is_recorded_as_mobile_banking(self):
        payment, _ = self.start_payment()
        wallet = self.validation(payment, card_type="bKash-bKash")
        with mock.patch(VALIDATE, return_value=json_response(wallet)):
            self.callback("SUCCESS", payment)
        payment.refresh_from_db()
        self.assertEqual(payment.status, "PAID")
        self.assertEqual(payment.method, "MOBILE_BANKING")

    def test_amount_mismatch_marks_payment_failed_and_leaves_order_pending(self):
        payment, _ = self.start_payment()
        with mock.patch(VALIDATE, return_value=json_response(self.validation(payment, amount="450.00"))):
            response = self.callback("SUCCESS", payment)
        self.assertIn("/payment/failed", response["Location"])
        payment.refresh_from_db()
        self.order.refresh_from_db()
        self.assertEqual(payment.status, "FAILED")
        self.assertEqual(self.order.status, "PENDING")

    def test_validation_from_another_store_is_rejected(self):
        payment, _ = self.start_payment()
        with mock.patch(VALIDATE, return_value=json_response(self.validation(payment, store_id="other-store"))):
            self.callback("SUCCESS", payment)
        payment.refresh_from_db()
        self.assertEqual(payment.status, "FAILED")

    def test_gateway_outage_keeps_payment_pending_until_the_ipn_confirms(self):
        payment, _ = self.start_payment()
        with mock.patch(VALIDATE, side_effect=requests.Timeout("slow")):
            response = self.callback("SUCCESS", payment)
        # Unknown yet: the frontend keeps checking on the success page.
        self.assertIn("/payment/success", response["Location"])
        payment.refresh_from_db()
        self.assertEqual(payment.status, "PENDING")

        with mock.patch(VALIDATE, return_value=json_response(self.validation(payment))):
            ipn = APIClient().post("/api/payments/ipn/", {"tran_id": payment.transaction_id, "val_id": "VAL-1"})
        self.assertEqual(ipn.status_code, 200)
        payment.refresh_from_db()
        self.assertEqual(payment.status, "PAID")

    def test_repeated_callbacks_validate_only_once(self):
        payment, _ = self.start_payment()
        with mock.patch(VALIDATE, return_value=json_response(self.validation(payment))) as validate:
            first = self.callback("SUCCESS", payment)
            second = self.callback("SUCCESS", payment)
        self.assertEqual(validate.call_count, 1)
        self.assertIn("/payment/success", first["Location"])
        self.assertIn("/payment/success", second["Location"])

    def test_fail_callback_cannot_undo_a_paid_payment(self):
        payment, _ = self.start_payment()
        with mock.patch(VALIDATE, return_value=json_response(self.validation(payment))):
            self.callback("SUCCESS", payment)
        late = self.callback("FAILED", payment)
        payment.refresh_from_db()
        self.assertEqual(payment.status, "PAID")
        self.assertIn("/payment/success", late["Location"])

    def test_cancel_callback_marks_payment_cancelled(self):
        payment, _ = self.start_payment()
        response = self.callback("CANCELLED", payment, val_id=None)
        payment.refresh_from_db()
        self.assertEqual(payment.status, "CANCELLED")
        self.assertIn("/payment/failed", response["Location"])

    @override_settings(FRONTEND_URL="https://app.example.com/")
    def test_frontend_redirect_has_no_double_slash(self):
        payment, _ = self.start_payment()
        response = self.callback("FAILED", payment, val_id=None)
        self.assertTrue(response["Location"].startswith("https://app.example.com/payment/failed"))
        self.assertNotIn("com//", response["Location"])

    # IPN ----------------------------------------------------------------
    def test_ipn_rejects_a_payment_that_fails_validation(self):
        payment, _ = self.start_payment()
        with mock.patch(VALIDATE, return_value=json_response(self.validation(payment, status="INVALID_TRANSACTION"))):
            response = APIClient().post("/api/payments/ipn/", {"tran_id": payment.transaction_id, "val_id": "VAL-1"})
        self.assertEqual(response.status_code, 400)
        payment.refresh_from_db()
        self.assertEqual(payment.status, "FAILED")

    # order rules that protect money -------------------------------------
    def test_staff_cannot_cancel_an_order_that_is_already_paid(self):
        payment, _ = self.start_payment()
        with mock.patch(VALIDATE, return_value=json_response(self.validation(payment))):
            self.callback("SUCCESS", payment)
        staff = APIClient()
        staff.force_authenticate(self.staff)
        response = staff.patch(f"/api/orders/{self.order.id}/status/", {"status": "CANCELLED"}, format="json")
        self.assertEqual(response.status_code, 400)
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, "CONFIRMED")

    def test_payment_arriving_for_a_cancelled_order_is_flagged_for_refund(self):
        self.order.status = "CANCELLED"
        self.order.save()
        payment = Payment.objects.create(
            order=self.order, amount=Decimal("500.00"), transaction_id="TXN-LATE-1",
        )
        with mock.patch(VALIDATE, return_value=json_response(self.validation(payment))):
            self.callback("SUCCESS", payment)
        payment.refresh_from_db()
        self.order.refresh_from_db()
        self.assertEqual(payment.status, "PAID")
        self.assertTrue(payment.gateway_response.get("refund_required"))
        self.assertEqual(self.order.status, "CANCELLED")

    # counter payments ---------------------------------------------------
    def test_staff_can_record_a_cash_payment_once(self):
        staff = APIClient()
        staff.force_authenticate(self.staff)
        response = staff.post("/api/payments/offline/", {"order_id": self.order.id, "method": "CASH"}, format="json")
        self.assertEqual(response.status_code, 201, response.content)
        payment = Payment.objects.get(order=self.order)
        self.assertEqual((payment.status, payment.method), ("PAID", "CASH"))
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, "CONFIRMED")

        again = staff.post("/api/payments/offline/", {"order_id": self.order.id, "method": "CASH"}, format="json")
        self.assertEqual(again.status_code, 400)

    def test_customer_cannot_record_a_counter_payment(self):
        response = self.client.post("/api/payments/offline/", {"order_id": self.order.id, "method": "CASH"}, format="json")
        self.assertEqual(response.status_code, 403)
        self.assertFalse(Payment.objects.exists())


class CustomerPhoneTests(TestCase):

    def setUp(self):
        self.customer = User.objects.create_user(
            email="phone@example.com", password="StrongPass123", role="CUSTOMER",
        )
        self.client = APIClient()
        self.client.force_authenticate(self.customer)

    def test_customer_can_add_a_phone_number_for_payments(self):
        response = self.client.patch("/api/auth/me/", {"phone": "+880 1712-345678"}, format="json")
        self.assertEqual(response.status_code, 200, response.content)
        self.customer.refresh_from_db()
        self.assertEqual(self.customer.phone, "+8801712345678")

    def test_invalid_phone_number_is_rejected(self):
        response = self.client.patch("/api/auth/me/", {"phone": "abc"}, format="json")
        self.assertEqual(response.status_code, 400)
