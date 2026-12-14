import json
import logging
import uuid

from django.conf import settings
from django.db import transaction
from django.http import HttpResponseRedirect
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsCustomer, IsStaffOrAdmin
from orders.models import Order
from . import services, stripe_gateway
from .models import Payment
from .serializers import PaymentSerializer
from .services import GatewayError

logger = logging.getLogger(__name__)

COUNTER_METHODS = {"CASH": "Cash at counter", "CARD": "Card at counter"}


def _callback_data(request):
    return request.data if request.method == "POST" else request.query_params


def _redirect(path, order_id=None):
    return HttpResponseRedirect(services.frontend_url(path, order_id))


def _start_session(request, payment, order):
    """Returns (gateway_url, session) from whichever gateway is configured."""
    if settings.PAYMENT_GATEWAY == "stripe":
        session = stripe_gateway.create_checkout_session(payment, order, services.backend_base(request))
        return session.get("url"), session
    session = services.create_session(payment, request.user, order, services.callback_urls(request))
    return session.get("GatewayPageURL"), session


class InitiatePaymentView(APIView):
    """Starts an SSLCommerz payment page for an order and returns its URL."""

    permission_classes = [IsAuthenticated, IsCustomer]

    def post(self, request):
        order_id = request.data.get("order_id")
        if not order_id:
            return Response({"error": "order_id is required."}, status=status.HTTP_400_BAD_REQUEST)

        order = get_object_or_404(Order, pk=order_id, customer=request.user)

        if order.status == "CANCELLED":
            return Response({"error": "A cancelled order cannot be paid."}, status=status.HTTP_400_BAD_REQUEST)
        if order.total_amount <= 0:
            return Response({"error": "Invalid order amount."}, status=status.HTTP_400_BAD_REQUEST)
        if not request.user.phone:
            return Response(
                {"error": "Add a phone number to your account before paying online."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            order = Order.objects.select_for_update().get(pk=order.pk)

            if order.payments.filter(status="PAID").exists():
                return Response({"error": "This order is already paid."}, status=status.HTTP_400_BAD_REQUEST)

            # A pending attempt for a different amount is no longer valid.
            order.payments.filter(status="PENDING").exclude(amount=order.total_amount).update(status="CANCELLED")

            payment = order.payments.filter(status="PENDING").first()
            if payment is None:
                payment = Payment.objects.create(
                    order=order,
                    amount=order.total_amount,
                    transaction_id=f"TXN-{order.id}-{uuid.uuid4().hex[:12]}",
                )

        try:
            gateway_url, session = _start_session(request, payment, order)
        except GatewayError as exc:
            logger.warning("SSLCommerz session request failed for %s: %s", payment.transaction_id, exc)
            services.mark_failed(payment.pk, "FAILED", str(exc))
            return Response(
                {"error": "Unable to reach the payment gateway. Please try again."},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        if not gateway_url:
            reason = session.get("failedreason") or "Session could not be created."
            logger.warning("SSLCommerz refused payment %s: %s", payment.transaction_id, reason)
            services.mark_failed(payment.pk, "FAILED", reason)
            return Response(
                {"error": f"Payment could not be started: {reason}"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        payment.session_key = session.get("sessionkey") or session.get("id", "")
        payment.gateway_response = session
        payment.save(update_fields=["session_key", "gateway_response", "updated_at"])

        return Response({
            "message": "Payment session created.",
            "payment_id": payment.id,
            "gateway_url": gateway_url,
        })


def _handle_success(payment, data):
    val_id = data.get("val_id")
    if not val_id:
        logger.warning("Success callback without val_id for %s; waiting for the IPN.", payment.transaction_id)
        return _redirect("/payment/success", payment.order_id)

    try:
        validation = services.validate_transaction(val_id)
    except GatewayError as exc:
        # We cannot confirm right now. Do not call it failed: the IPN settles it later.
        logger.warning("Validation unavailable for %s: %s", payment.transaction_id, exc)
        return _redirect("/payment/success", payment.order_id)

    ok, reason = services.check_validation(payment, validation)
    if not ok:
        logger.warning("Payment %s rejected: %s", payment.transaction_id, reason)
        services.mark_failed(payment.pk, "FAILED", reason)
        return _redirect("/payment/failed", payment.order_id)

    services.mark_paid(payment.pk, validation)
    return _redirect("/payment/success", payment.order_id)


def process_callback(request, outcome):
    """Handles the browser being sent back by SSLCommerz (success, fail or cancel)."""
    data = _callback_data(request)
    tran_id = data.get("tran_id")
    payment = Payment.objects.filter(transaction_id=tran_id).first() if tran_id else None

    if payment is None:
        logger.warning("Payment callback (%s) for unknown transaction %r", outcome, tran_id)
        return _redirect("/payment/failed")

    if payment.status == "PAID":
        return _redirect("/payment/success", payment.order_id)

    if outcome == "SUCCESS":
        return _handle_success(payment, data)

    services.mark_failed(payment.pk, outcome)
    return _redirect("/payment/failed", payment.order_id)


class PaymentSuccessView(APIView):
    authentication_classes = []
    permission_classes = []

    def post(self, request):
        return process_callback(request, "SUCCESS")

    def get(self, request):
        return process_callback(request, "SUCCESS")


class PaymentFailView(APIView):
    authentication_classes = []
    permission_classes = []

    def post(self, request):
        return process_callback(request, "FAILED")

    def get(self, request):
        return process_callback(request, "FAILED")


class PaymentCancelView(APIView):
    authentication_classes = []
    permission_classes = []

    def post(self, request):
        return process_callback(request, "CANCELLED")

    def get(self, request):
        return process_callback(request, "CANCELLED")


class PaymentIPNView(APIView):
    """Server-to-server notification from SSLCommerz. This is the source of truth."""

    authentication_classes = []
    permission_classes = []

    def post(self, request):
        tran_id = request.data.get("tran_id")
        val_id = request.data.get("val_id")
        if not tran_id or not val_id:
            return Response({"error": "Invalid IPN data."}, status=status.HTTP_400_BAD_REQUEST)

        payment = Payment.objects.filter(transaction_id=tran_id).first()
        if payment is None:
            return Response({"error": "Unknown transaction."}, status=status.HTTP_404_NOT_FOUND)

        if payment.status == "PAID":
            return Response({"message": "Payment already verified."})

        try:
            validation = services.validate_transaction(val_id)
        except GatewayError:
            # 503 makes SSLCommerz send the IPN again later.
            return Response({"error": "Gateway unavailable, retry later."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        ok, reason = services.check_validation(payment, validation)
        if not ok:
            logger.warning("IPN rejected payment %s: %s", tran_id, reason)
            services.mark_failed(payment.pk, "FAILED", reason)
            return Response({"error": "Payment validation failed."}, status=status.HTTP_400_BAD_REQUEST)

        services.mark_paid(payment.pk, validation)
        return Response({"message": "Payment verified."})


class CounterPaymentView(APIView):
    """Staff record cash or card payments taken at the counter."""

    permission_classes = [IsAuthenticated, IsStaffOrAdmin]

    def post(self, request):
        method = request.data.get("method", "CASH")
        if method not in COUNTER_METHODS:
            return Response({"error": "Method must be CASH or CARD."}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            order = get_object_or_404(
                Order.objects.select_for_update(),
                pk=request.data.get("order_id"),
            )

            if order.status == "CANCELLED":
                return Response({"error": "A cancelled order cannot be paid."}, status=status.HTTP_400_BAD_REQUEST)
            if order.payments.filter(status="PAID").exists():
                return Response({"error": "This order is already paid."}, status=status.HTTP_400_BAD_REQUEST)

            payment = Payment.objects.create(
                order=order,
                amount=order.total_amount,
                method=method,
                status="PAID",
                transaction_id=f"CNT-{order.id}-{uuid.uuid4().hex[:12]}",
                payment_channel=COUNTER_METHODS[method],
                gateway_response={"recorded_by": request.user.email},
            )

            if order.status == "PENDING":
                order.status = "CONFIRMED"
                order.save(update_fields=["status", "updated_at"])

        return Response(
            {"message": "Payment recorded.", "payment": PaymentSerializer(payment).data},
            status=status.HTTP_201_CREATED,
        )


class PaymentListView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        if request.user.role in ["ADMIN", "STAFF"]:
            payments = Payment.objects.select_related("order", "order__customer")
        else:
            payments = Payment.objects.filter(order__customer=request.user).select_related("order")

        serializer = PaymentSerializer(payments, many=True)
        return Response(serializer.data)


class BillDetailView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request, pk):

        order = get_object_or_404(
            Order.objects.prefetch_related("items", "payments"),
            pk=pk,
        )

        if request.user.role not in ["ADMIN", "STAFF"] and order.customer_id != request.user.id:
            return Response({"error": "You cannot access this bill."}, status=status.HTTP_403_FORBIDDEN)

        payments = PaymentSerializer(order.payments.all(), many=True).data

        items = [
            {
                "food_name": item.food_name,
                "unit_price": item.unit_price,
                "quantity": item.quantity,
                "total": item.get_cost(),
            }
            for item in order.items.all()
        ]

        return Response({
            "order_id": order.id,
            "customer": order.customer.email,
            "order_status": order.status,
            "total_amount": order.total_amount,
            "items": items,
            "payments": payments,
        })


class PaymentGatewayInfoView(APIView):
    """Tells the frontend which gateway is active, so it only offers payment methods that work."""

    authentication_classes = []
    permission_classes = []

    def get(self, request):
        methods = ["CARD"] if settings.PAYMENT_GATEWAY == "stripe" else ["CARD", "MOBILE_BANKING"]
        return Response({"gateway": settings.PAYMENT_GATEWAY, "online_methods": methods})


def _settle_with_stripe(payment, session):
    services.mark_paid(
        payment.pk,
        session,
        method="CARD",
        gateway_ref=session.get("payment_intent") or session.get("id"),
        channel="Stripe",
    )


class StripeSuccessView(APIView):
    """Stripe sends the customer back here. The session is checked with Stripe before we trust it."""

    authentication_classes = []
    permission_classes = []

    def get(self, request):
        session_id = request.query_params.get("session_id")
        payment = Payment.objects.filter(session_key=session_id).first() if session_id else None
        if payment is None:
            logger.warning("Stripe return for unknown session %r", session_id)
            return _redirect("/payment/failed")

        if payment.status == "PAID":
            return _redirect("/payment/success", payment.order_id)

        try:
            session = stripe_gateway.retrieve_session(session_id)
        except GatewayError as exc:
            # Cannot confirm right now. The webhook will settle it.
            logger.warning("Stripe session %s could not be retrieved: %s", session_id, exc)
            return _redirect("/payment/success", payment.order_id)

        if session.get("status") != "complete" or session.get("payment_status") == "unpaid":
            return _redirect("/payment/success", payment.order_id)

        ok, reason = stripe_gateway.check_session(payment, session)
        if not ok:
            logger.warning("Stripe payment %s rejected: %s", payment.transaction_id, reason)
            services.mark_failed(payment.pk, "FAILED", reason)
            return _redirect("/payment/failed", payment.order_id)

        _settle_with_stripe(payment, session)
        return _redirect("/payment/success", payment.order_id)


class StripeCancelView(APIView):
    """The customer left the Stripe page. Their pending attempt is cancelled; the order stays saved."""

    authentication_classes = []
    permission_classes = []

    def get(self, request):
        order_id = request.query_params.get("order_id")
        payment = None
        if order_id:
            payment = (
                Payment.objects.filter(order_id=order_id, status="PENDING")
                .exclude(session_key="")
                .order_by("-created_at")
                .first()
            )
        if payment is not None:
            services.mark_failed(payment.pk, "CANCELLED")
        return _redirect("/payment/failed", order_id)


class StripeWebhookView(APIView):
    """Stripe calls this for every payment event. It is the reliable record, even if the browser closes."""

    authentication_classes = []
    permission_classes = []

    def post(self, request):
        payload = request.body
        signature = request.headers.get("Stripe-Signature", "")
        if not stripe_gateway.verify_signature(payload, signature, settings.STRIPE_WEBHOOK_SECRET):
            logger.warning("Stripe webhook with an invalid signature was rejected.")
            return Response({"error": "Invalid signature."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            event = json.loads(payload)
        except ValueError:
            return Response({"error": "Invalid JSON."}, status=status.HTTP_400_BAD_REQUEST)

        kind = event.get("type")
        session = (event.get("data") or {}).get("object") or {}
        session_id = session.get("id")
        payment = Payment.objects.filter(session_key=session_id).first() if session_id else None

        if payment is not None and payment.status != "PAID":
            if kind in ("checkout.session.completed", "checkout.session.async_payment_succeeded"):
                ok, reason = stripe_gateway.check_session(payment, session)
                if ok:
                    _settle_with_stripe(payment, session)
                else:
                    logger.warning("Stripe webhook rejected payment %s: %s", payment.transaction_id, reason)
                    services.mark_failed(payment.pk, "FAILED", reason)
            elif kind == "checkout.session.async_payment_failed":
                services.mark_failed(payment.pk, "FAILED")
            elif kind == "checkout.session.expired":
                services.mark_failed(payment.pk, "CANCELLED")

        return Response({"received": True})
