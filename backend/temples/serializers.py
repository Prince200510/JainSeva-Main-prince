from rest_framework import serializers
from .models import Temple

class TempleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Temple
        fields = ['id', 'name', 'image_url', 'online', 'offline', 'distance', 'timing', 'address']
