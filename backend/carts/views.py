from django.shortcuts import get_object_or_404
from django.db import transaction
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, serializers
from rest_framework.permissions import IsAuthenticated
from .models import Cart, CartItem
from .serializers import CartSerializer
from foods.models import FoodItem
from accounts.permissions import IsCustomer


class AddToCartSerializer(serializers.Serializer):

    food_id = serializers.IntegerField()

    quantity = serializers.IntegerField(
        min_value=1
    )

class CartView(APIView):

    permission_classes = [IsAuthenticated, IsCustomer]

    def get(self, request):

        cart, created = Cart.objects.get_or_create(
            customer=request.user
        )

        serializer = CartSerializer(cart)

        return Response(serializer.data)


class AddToCartView(APIView):

    permission_classes = [IsAuthenticated, IsCustomer]

    def post(self, request):

        serializer = AddToCartSerializer(data=request.data)

        serializer.is_valid(raise_exception=True)

        food_id = serializer.validated_data['food_id']
        quantity = serializer.validated_data['quantity']

        food = get_object_or_404(
            FoodItem,
            id=food_id
        )

        if not food.is_available or not food.category.is_active:
            return Response(
                {"error": "This food is unavailable."},
                status=status.HTTP_400_BAD_REQUEST
            )

        cart, created = Cart.objects.get_or_create(
            customer=request.user
        )

        with transaction.atomic():

            cart_item, created = CartItem.objects.get_or_create(
                cart=cart,
                food=food,
                defaults={'quantity': quantity}
            )

            if not created:
                cart_item.quantity += quantity
                cart_item.save()

        return Response(
            CartSerializer(cart).data,
            status=status.HTTP_200_OK
        )



class UpdateQuantitySerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=1)


class UpdateCartItemView(APIView):

    permission_classes = [IsAuthenticated, IsCustomer]

    def patch(self, request, pk):

        serializer = UpdateQuantitySerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        cart = get_object_or_404(Cart,customer=request.user)
        cart_item = get_object_or_404(CartItem,id=pk,cart=cart)

        cart_item.quantity = serializer.validated_data['quantity']
        cart_item.save()

        return Response(
            CartSerializer(cart).data,
            status=status.HTTP_200_OK
        )


class RemoveCartItemView(APIView):

    permission_classes = [IsAuthenticated, IsCustomer]

    def delete(self, request, pk):

        cart = get_object_or_404(Cart,customer=request.user)

        cart_item = get_object_or_404(CartItem,id=pk, cart=cart)

        cart_item.delete()

        return Response(
            {"message": "Item removed successfully."},
            status=status.HTTP_200_OK
        )
