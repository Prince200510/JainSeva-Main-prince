from django.db import models
from django.utils import timezone
from temples.models import Temple

class Event(models.Model):
    STATUS_CHOICES = [
        ('upcoming', 'Upcoming'),
        ('ongoing', 'Ongoing'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
    ]
    
    # Original fields from migrations
    title = models.CharField(max_length=255)
    note = models.TextField(blank=True)
    address = models.CharField(max_length=255, blank=True)
    duration = models.CharField(max_length=100, blank=True)  # This replaced 'date' in migration 0006
    time = models.CharField(max_length=100, blank=True)
    image_url = models.URLField(blank=True, null=True)
    
    # Added in migration 0002
    price = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    
    # Added in migration 0003
    offline_available = models.BooleanField(default=True)
    online_available = models.BooleanField(default=False)
    
    # Added in migration 0004
    creator_phone = models.CharField(max_length=15, blank=True)
    
    # Added in migration 0005
    created_at = models.DateTimeField(auto_now_add=True, null=True)
    created_by = models.ForeignKey('authapp.CustomUser', on_delete=models.CASCADE, related_name='created_events', blank=True, null=True)
    current_bookings = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    max_participants = models.PositiveIntegerField(blank=True, null=True)
    temple = models.ForeignKey(Temple, on_delete=models.CASCADE, related_name='events', blank=True, null=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    # Additional fields for better functionality
    # Add time slots as a JSON field for available booking slots
    time_slots = models.JSONField(default=list, blank=True, help_text="List of available time slots for booking, e.g. ['10:00-11:00', '11:00-12:00']")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='upcoming')
    capacity = models.IntegerField(default=100)
    booked_count = models.IntegerField(default=0)
    location = models.CharField(max_length=255, blank=True, null=True)
    description = models.TextField(blank=True, null=True)
    
    class Meta:
        ordering = ['-created_at']
        
    def __str__(self):
        return f"{self.title} at {self.temple.name if self.temple else 'Unknown Temple'}"
    
    @property
    def available_spots(self):
        return max(0, (self.max_participants or self.capacity) - (self.current_bookings or self.booked_count))
    
    @property
    def is_fully_booked(self):
        max_capacity = self.max_participants or self.capacity
        current_count = self.current_bookings or self.booked_count
        return current_count >= max_capacity
