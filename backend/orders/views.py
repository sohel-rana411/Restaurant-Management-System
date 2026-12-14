from decimal import Decimal
from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from carts.models import Cart
from .models import Order, OrderItem
from .serializers import OrderSerializer
from accounts.permissions import IsCustomer, IsStaffOrAdmin
from tables.models import RestaurantTable


class PlaceOrderView(APIView):
    permission_classes = [IsAuthenticated, IsCustomer]

    def post(self, request):
        order_type = request.data.get('order_type', 'TAKEAWAY')
        notes = request.data.get('notes', '')
        table_id = request.data.get('table')

        if order_type not in ['DINE_IN', 'TAKEAWAY']:
            return Response(
                {'error': 'Invalid order type.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        if order_type == 'DINE_IN' and not table_id:
            return Response(
                {'error': 'Table is required for Dine In.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if order_type == 'TAKEAWAY':
            table_id = None

        with transaction.atomic():

            cart = get_object_or_404(
                Cart.objects.select_for_update(),
                customer=request.user
            )

            cart_items = list(
                cart.items.select_related(
                    'food',
                    'food__category'
                )
            )

            if not cart_items:
                return Response(
                    {'error': 'Your cart is empty.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            for item in cart_items:

                if not item.food.is_available or not item.food.category.is_active:
                    return Response(
                        {
                            'error': f'{item.food.name} is currently unavailable.'
                        },
                        status=status.HTTP_400_BAD_REQUEST
                    )
                
            table = None

            if order_type == 'DINE_IN':

                table = get_object_or_404(
                    RestaurantTable.objects.select_for_update(),
                    id=table_id
                )

                if table.status != 'AVAILABLE':
                    return Response(
                        {'error': 'This table is not available.'},
                        status=status.HTTP_400_BAD_REQUEST
                    )

            total_amount = sum(
                (
                    item.food.price * item.quantity
                    for item in cart_items
                ),
                Decimal('0.00')
            )

            order = Order.objects.create(
                customer=request.user,
                table=table,
                order_type=order_type,
                notes=notes,
                total_amount=total_amount
            )

            order_items = []

            for item in cart_items:

                order_items.append(
                    OrderItem(
                        order=order,
                        food=item.food,
                        food_name=item.food.name,
                        unit_price=item.food.price,
                        quantity=item.quantity
                    )
                )

            OrderItem.objects.bulk_create(order_items)

            if table:
                table.status = 'RESERVED'
                table.save(update_fields=['status', 'updated_at'])

            cart.items.all().delete()

        serializer = OrderSerializer(order)

        return Response(
            {
                'message': 'Order placed successfully.',
                'order': serializer.data
            },
            status=status.HTTP_201_CREATED
        )


class OrderListView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        if request.user.role in ['ADMIN', 'STAFF']:

            orders = Order.objects.all()

        else:

            orders = Order.objects.filter(
                customer=request.user
            )

        orders = orders.prefetch_related('items')

        serializer = OrderSerializer(orders, many=True)

        return Response(serializer.data)


class OrderDetailView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request, pk):

        if request.user.role in ['ADMIN', 'STAFF']:

            order = get_object_or_404(Order, id=pk)

        else:

            order = get_object_or_404(
                Order,
                id=pk,
                customer=request.user
            )

        serializer = OrderSerializer(order)

        return Response(serializer.data)


class UpdateOrderStatusView(APIView):

    permission_classes = [IsAuthenticated, IsStaffOrAdmin]

    def patch(self, request, pk):

        order = get_object_or_404(Order, id=pk)

        new_status = request.data.get('status')

        
        allowed_transitions = {
            'PENDING': ['CONFIRMED', 'CANCELLED'],
            'CONFIRMED': ['PREPARING', 'CANCELLED'],
            'PREPARING': ['READY'],
            'READY': ['COMPLETED'],
            'COMPLETED': [],
            'CANCELLED': [],
        }

        if new_status not in allowed_transitions.get(
                order.status, []
            ):
                return Response(
                    {
                        'error': (
                            f'Cannot change {order.status} '
                            f'to {new_status}.'
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

        if new_status == 'CANCELLED' and order.payments.filter(status='PAID').exists():
            return Response(
                {
                    'error': (
                        'This order is already paid. Refund the payment '
                        'in the SSLCommerz merchant panel before cancelling.'
                    )
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        if order.status in ['COMPLETED', 'CANCELLED']:
            return Response(
                {'error': 'This order can no longer be updated.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        with transaction.atomic():

            order.status = new_status
            order.save(update_fields=['status', 'updated_at'])

            if order.table and new_status in ['COMPLETED', 'CANCELLED']:
                order.table.status = 'AVAILABLE'
                order.table.save(update_fields=['status', 'updated_at'])

        return Response(
            {
                'message': 'Order status updated successfully.',
                'order': OrderSerializer(order).data
            }
        )


class CancelOrderView(APIView):

    permission_classes = [IsAuthenticated, IsCustomer]

    def post(self, request, pk):

        with transaction.atomic():

            order = get_object_or_404(
                Order.objects.select_for_update(),
                id=pk,
                customer=request.user
            )

            if order.status != 'PENDING':
                return Response(
                    {
                        'error': 'Only pending orders can be cancelled.'
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            order.status = 'CANCELLED'
            order.save(update_fields=['status', 'updated_at'])

            if order.table:
                order.table.status = 'AVAILABLE'
                order.table.save(update_fields=['status', 'updated_at'])

        return Response(
            {'message': 'Order cancelled successfully.'},
            status=status.HTTP_200_OK
        )
