from django.shortcuts import render
from rest_framework import generics, status
from rest_framework.decorators import api_view
from rest_framework.response import Response
from django.http import JsonResponse
from .models import Event
from .serializers import EventSerializer
from temples.models import Temple

class EventListCreateAPIView(generics.ListCreateAPIView):
    queryset = Event.objects.filter(is_active=True)
    serializer_class = EventSerializer

class EventDeleteAPIView(generics.DestroyAPIView):
    queryset = Event.objects.all()
    serializer_class = EventSerializer

@api_view(['GET'])
def get_all_events(request):
    """Get all events across all temples"""
    events = Event.objects.filter(is_active=True).select_related('temple')
    serializer = EventSerializer(events, many=True)
    return Response(serializer.data)

@api_view(['GET'])
def get_temple_events(request, temple_id):
    """Get events for a specific temple"""
    try:
        temple = Temple.objects.get(id=temple_id, is_active=True)
        events = Event.objects.filter(temple=temple, is_active=True)
        serializer = EventSerializer(events, many=True)
        return Response(serializer.data)
    except Temple.DoesNotExist:
        return Response({'error': 'Temple not found'}, status=status.HTTP_404_NOT_FOUND)

@api_view(['POST'])
def book_event(request):
    """Book an event, but prevent duplicate bookings for the same user and event"""
    event_id = request.data.get('event_id')
    user_phone = request.data.get('user_phone')

    if not event_id or not user_phone:
        return Response({'error': 'Event ID and user phone are required'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        event = Event.objects.get(id=event_id, is_active=True)

        # Check for existing payment/booking for this user and event
        from payments.models import Payment
        if Payment.objects.filter(event=event, customer_phone=user_phone).exists():
            return Response({'error': 'You have already booked this event.'}, status=status.HTTP_400_BAD_REQUEST)

        if event.is_fully_booked:
            return Response({'error': 'Event is fully booked'}, status=status.HTTP_400_BAD_REQUEST)

        # Increment booked count (or create booking/payment as needed)
        event.booked_count += 1
        event.save()

        # (Optional) Create a Payment or Booking record here if needed

        return Response({'message': 'Event booked successfully', 'available_spots': event.available_spots})

    except Event.DoesNotExist:
        return Response({'error': 'Event not found'}, status=status.HTTP_404_NOT_FOUND)
