from django.contrib import admin

from .models import CustomUser

@admin.register(CustomUser)
class CustomUserAdmin(admin.ModelAdmin):
	list_display = ("id", "name", "phone", "role", "dob", "years_experience", "language", "is_active", "created_at")
	search_fields = ("name", "phone", "role", "language")
	list_filter = ("role", "is_active", "language")
	fieldsets = (
		(None, {
			'fields': ("name", "phone", "email", "role", "dob", "years_experience", "language", "is_active")
		}),
		("Meta", {
			'fields': ("created_by", "assigned_temple", "created_at", "updated_at")
		}),
	)
