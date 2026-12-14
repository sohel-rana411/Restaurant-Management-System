from django.contrib import admin
from .models import RestaurantTable


@admin.register(RestaurantTable)
class RestaurantTableAdmin(admin.ModelAdmin):

    list_display = ('id','table_number','seating_capacity','status','created_at', )
    list_filter = ('status','seating_capacity',)
    search_fields = ('table_number',)

