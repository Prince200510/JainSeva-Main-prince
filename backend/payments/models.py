from django.db import models
from events.models import Event

class Payment(models.Model):
    PAYMENT_STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('completed', 'Completed'),
        ('failed', 'Failed'),
        ('refunded', 'Refunded'),
    ]
    
    SERVICE_MODE_CHOICES = [
        ('mandir', 'Mandir'),
        ('online', 'Online'),
    ]

    # Razorpay related fields
    razorpay_payment_id = models.CharField(max_length=100, blank=True, null=True)
    razorpay_order_id = models.CharField(max_length=100, blank=True, null=True)
    razorpay_signature = models.CharField(max_length=200, blank=True, null=True)
    
    # Booking details
    event = models.ForeignKey(Event, on_delete=models.CASCADE, blank=True, null=True, related_name='payments')
    service_mode = models.CharField(max_length=10, choices=SERVICE_MODE_CHOICES, default='mandir')
    selected_puja = models.CharField(max_length=100)
    
    # Customer details
    customer_name = models.CharField(max_length=100)
    customer_email = models.EmailField(blank=True, null=True)
    customer_phone = models.CharField(max_length=15)
    
    # Booking details for online mode
    booking_date = models.DateField(blank=True, null=True)
    booking_time = models.CharField(max_length=50, blank=True, null=True)
    
    # Payment details
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    currency = models.CharField(max_length=3, default='INR')
    status = models.CharField(max_length=10, choices=PAYMENT_STATUS_CHOICES, default='pending')
    
    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    # Online meeting fields
    meet_url = models.URLField(blank=True, null=True)
    meet_started = models.BooleanField(default=False)
    meeting_start_time = models.DateTimeField(blank=True, null=True)
    meeting_end_time = models.DateTimeField(blank=True, null=True)

    def __str__(self):
        return f"Payment {self.id} - {self.customer_name} - {self.amount} {self.currency}"

    class Meta:
        ordering = ['-created_at']
