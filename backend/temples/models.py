
from django.db import models

class Temple(models.Model):
	name = models.CharField(max_length=255)
	description = models.TextField(blank=True)
	photo = models.ImageField(upload_to='temple_photos/', blank=True, null=True)
	priest_name = models.CharField(max_length=255, blank=True)
	priest_photo = models.ImageField(upload_to='priest_photos/', blank=True, null=True)
	image_url = models.URLField(blank=True, null=True)
	online = models.BooleanField(default=False)
	offline = models.BooleanField(default=False)
	distance = models.CharField(max_length=50, blank=True)
	timing = models.CharField(max_length=100, blank=True)
	address = models.CharField(max_length=255, blank=True)
	opening_time = models.TimeField(null=True, blank=True)
	closing_time = models.TimeField(null=True, blank=True)
	dob = models.DateField(blank=True, null=True, help_text="Priest Date of Birth")
	years_experience = models.PositiveIntegerField(blank=True, null=True, help_text="Priest Years of Experience")
	created_by = models.ForeignKey('authapp.CustomUser', on_delete=models.CASCADE, related_name='created_temples', null=True, blank=True)
	total_revenue = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
	is_active = models.BooleanField(default=True)
	created_at = models.DateTimeField(auto_now_add=True, null=True)
	updated_at = models.DateTimeField(auto_now=True)

	def __str__(self):
		return self.name

	def get_sub_admin(self):
		"""Get the sub admin assigned to this temple"""
		return self.sub_admins.filter(is_active=True).first()

	def calculate_total_revenue(self):
		"""Calculate total revenue from all events of this temple"""
		from payments.models import Payment
		total = Payment.objects.filter(
			event__temple=self,
			status='completed'
		).aggregate(total=models.Sum('amount'))['total'] or 0
		self.total_revenue = total
		self.save()
		return total
