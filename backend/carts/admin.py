from django.contrib import admin
from .models import Cart, CartItem


class CartItemInline(admin.TabularInline):

    model = CartItem
    extra = 0

@admin.register(Cart)
class CartAdmin(admin.ModelAdmin):

    list_display = ('id','customer','created_at','updated_at',)
    search_fields = ('customer__email',)
    inlines = [CartItemInline]


@admin.register(CartItem)
class CartItemAdmin(admin.ModelAdmin):

    list_display = ('id','cart','food','quantity',)
    list_filter = ('food',)

