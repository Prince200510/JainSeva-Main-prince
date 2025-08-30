from rest_framework import generics
from rest_framework.response import Response
from rest_framework import status
from .models import Booking
from .serializers import BookingSerializer

class BookingListCreateView(generics.ListCreateAPIView):
	queryset = Booking.objects.all().order_by('-created_at')
	serializer_class = BookingSerializer

	def create(self, request, *args, **kwargs):
		serializer = self.get_serializer(data=request.data)
		serializer.is_valid(raise_exception=True)
		self.perform_create(serializer)
		return Response({ 'success': True, 'booking': serializer.data }, status=status.HTTP_201_CREATED)
