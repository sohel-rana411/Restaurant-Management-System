from django.contrib import admin
from .models import FoodItem, FoodImage


class FoodImageInline(admin.TabularInline):

    model = FoodImage
    extra = 1

@admin.register(FoodItem)
class FoodItemAdmin(admin.ModelAdmin):

    list_display = ('id','name','category','price','is_available','created_at',)

    list_filter = ('category','is_available',)

    search_fields = ('name','description',)
    inlines = [FoodImageInline]


@admin.register(FoodImage)
class FoodImageAdmin(admin.ModelAdmin):

    list_display = ('id','food','created_at',)

