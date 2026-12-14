from django.contrib import admin
from .models import Order, OrderItem

class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = ('food','food_name','unit_price','quantity',)

@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):

    list_display = ('id','customer','order_type','status','total_amount','created_at',)
    list_filter = ('status','order_type','created_at',)
    search_fields = ('customer__email',)
    inlines = [OrderItemInline]
    readonly_fields = ('customer','total_amount','created_at','updated_at',)

@admin.register(OrderItem)
class OrderItemAdmin(admin.ModelAdmin):

    list_display = ('id','order','food_name','unit_price','quantity',)
