from django.db import models
from django.contrib.auth.models import AbstractUser

class CustomUser(models.Model):
    USER_ROLE_CHOICES = [
        ('super_admin', 'Super Admin'),
        ('sub_admin', 'Sub Admin'),
        ('user', 'User'),
    ]
    
    phone = models.CharField(max_length=15, unique=True)
    name = models.CharField(max_length=100)
    email = models.EmailField(blank=True, null=True)
    role = models.CharField(max_length=15, choices=USER_ROLE_CHOICES, default='user')
    dob = models.DateField(blank=True, null=True, help_text="Date of Birth")
    years_experience = models.PositiveIntegerField(blank=True, null=True, help_text="Years of Experience")
    language = models.CharField(max_length=50, blank=True, null=True, help_text="Language")
    created_by = models.ForeignKey('self', on_delete=models.CASCADE, null=True, blank=True, related_name='created_users')
    assigned_temple = models.ForeignKey('temples.Temple', on_delete=models.CASCADE, null=True, blank=True, related_name='sub_admin')
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.name} ({self.role})"

    def is_super_admin(self):
        return self.role == 'super_admin'

    def is_sub_admin(self):
        return self.role == 'sub_admin'

    def is_user(self):
        return self.role == 'user'

    class Meta:
        db_table = 'auth_users'

class OTP(models.Model):
    phone = models.CharField(max_length=15, db_index=True)
    code = models.CharField(max_length=6)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    verified = models.BooleanField(default=False)
    attempts = models.PositiveIntegerField(default=0)

    class Meta:
        indexes = [models.Index(fields=['phone','created_at'])]
        ordering = ['-created_at']

    def is_expired(self):
        from django.utils import timezone
        return timezone.now() >= self.expires_at

    def __str__(self):
        return f"OTP {self.phone} {self.code} {'(expired)' if self.is_expired() else ''}"
