
from django.db import models
from events.models import Event

class Booking(models.Model):
	event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name='bookings')
	user_name = models.CharField(max_length=255)
	user_email = models.EmailField()
	user_phone = models.CharField(max_length=20)
	date = models.DateField()
	time_slot = models.CharField(max_length=50)
	status = models.CharField(max_length=20, default='booked')  
	created_at = models.DateTimeField(auto_now_add=True)
	updated_at = models.DateTimeField(auto_now=True)

	def __str__(self):
		return f"{self.user_name} - {self.event.title} ({self.date} {self.time_slot})"
