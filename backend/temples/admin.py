from django.contrib import admin

from .models import Temple

@admin.register(Temple)
class TempleAdmin(admin.ModelAdmin):
	list_display = ("id", "name", "priest_name", "timing", "address", "dob", "years_experience", "online", "offline", "is_active")
	search_fields = ("name", "priest_name", "address")
	list_filter = ("online", "offline", "is_active")
	fieldsets = (
		(None, {
			'fields': ("name", "description", "photo", "image_url", "address", "distance", "timing", "opening_time", "closing_time", "is_active")
		}),
		("Priest Info", {
			'fields': ("priest_name", "priest_photo", "dob", "years_experience")
		}),
		("Status", {
			'fields': ("online", "offline")
		}),
		("Meta", {
			'fields': ("created_by", "total_revenue", "created_at", "updated_at")
		}),
	)
