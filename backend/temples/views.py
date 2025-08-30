from django.shortcuts import render
from rest_framework import generics
from rest_framework.response import Response
from .models import Temple
from .serializers import TempleSerializer

# Create your views here.

class TempleListView(generics.ListAPIView):
    queryset = Temple.objects.all()
    serializer_class = TempleSerializer
    
    def list(self, request, *args, **kwargs):
        queryset = self.get_queryset()
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)
