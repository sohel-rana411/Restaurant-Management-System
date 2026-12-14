from django.db.models import Sum
from django.utils import timezone

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework import viewsets, status

from accounts.models import User
from accounts.permissions import IsAdmin
from foods.models import FoodItem
from orders.models import Order
from payments.models import Payment

from .serializers import AdminUserSerializer

class AdminDashboardView(APIView):

    permission_classes = [IsAuthenticated, IsAdmin]

    def get(self, request):

        today = timezone.localdate()

        total_orders = Order.objects.count()

        total_revenue = Payment.objects.filter(
            status="PAID"
        ).aggregate(
            total=Sum("amount")
        )["total"] or 0

        total_customers = User.objects.filter(
            role="CUSTOMER"
        ).count()

        total_foods = FoodItem.objects.count()

        pending_orders = Order.objects.filter(
            status="PENDING"
        ).count()

        completed_orders = Order.objects.filter(
            status="COMPLETED"
        ).count()

        cancelled_orders = Order.objects.filter(
            status="CANCELLED"
        ).count()

        today_revenue = Payment.objects.filter(
            status="PAID",
            updated_at__date=today
        ).aggregate(
            total=Sum("amount")
        )["total"] or 0

        recent_orders = Order.objects.select_related(
            "customer"
        ).order_by("-created_at")[:10]

        recent_orders_data = []

        for order in recent_orders:
            recent_orders_data.append({
                "id": order.id,
                "customer": order.customer.email,
                "total_amount": order.total_amount,
                "status": order.status,
                "created_at": order.created_at,
            })

        return Response({
            "total_orders": total_orders,
            "total_revenue": total_revenue,
            "total_customers": total_customers,
            "total_foods": total_foods,
            "pending_orders": pending_orders,
            "completed_orders": completed_orders,
            "cancelled_orders": cancelled_orders,
            "today_revenue": today_revenue,
            "recent_orders": recent_orders_data,
        })



class AdminUserManagementViewSet(viewsets.ModelViewSet):

    serializer_class = AdminUserSerializer
    permission_classes = [IsAuthenticated, IsAdmin]

    def get_queryset(self):
        return User.objects.all().order_by("-date_joined")

    def perform_update(self, serializer):
        if (
            self.get_object().pk == self.request.user.pk
            and serializer.validated_data.get("is_active") is False
        ):
            from rest_framework.exceptions import ValidationError
            raise ValidationError(
                "You cannot deactivate your own account."
            )

        serializer.save()

    def destroy(self, request, *args, **kwargs):
        user = self.get_object()

        if user.pk == request.user.pk:
            return Response(
                {"error": "You cannot delete your own account."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if user.role == "ADMIN":
            return Response(
                {"error": "Admin account cannot be deleted here."},
                status=status.HTTP_403_FORBIDDEN
            )

        return super().destroy(request, *args, **kwargs)
