from django.shortcuts import render
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator
from django.views import View
from rest_framework.decorators import api_view
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
import json
import razorpay
import hmac
import hashlib
from datetime import datetime
from .models import Payment
from events.models import Event
from temples.models import Temple
from django.db import models
from django.db.models import Sum
from django.db.models.functions import Coalesce

# Razorpay credentials
RAZORPAY_KEY_ID = 'rzp_test_R60owClmDqneC6'
RAZORPAY_KEY_SECRET = '3voe2LvgZNXbbgIk7qen0Rys'

# Initialize Razorpay client
razorpay_client = razorpay.Client(auth=(RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET))

@method_decorator(csrf_exempt, name='dispatch')
class CreateOrderView(View):
    def post(self, request):
        try:
            print("Received payment order request")
            data = json.loads(request.body)
            print("Request data:", data)
            
            amount = data.get('amount')  # Amount in paise
            currency = data.get('currency', 'INR')
            
            if not amount:
                return JsonResponse({
                    'success': False,
                    'error': 'Amount is required'
                }, status=400)
            
            # Create Razorpay order
            order_data = {
                'amount': int(amount),
                'currency': currency,
                'receipt': f'order_{data.get("receipt", "default")}',
                'payment_capture': 1
            }
            
            print("Creating Razorpay order with data:", order_data)
            order = razorpay_client.order.create(data=order_data)
            print("Razorpay order created:", order)
            
            return JsonResponse({
                'success': True,
                'order_id': order['id'],
                'amount': order['amount'],
                'currency': order['currency'],
                'key_id': RAZORPAY_KEY_ID
            })
            
        except json.JSONDecodeError:
            print("JSON decode error")
            return JsonResponse({
                'success': False,
                'error': 'Invalid JSON data'
            }, status=400)
        except Exception as e:
            print("Error creating order:", str(e))
            return JsonResponse({
                'success': False,
                'error': str(e)
            }, status=400)

@method_decorator(csrf_exempt, name='dispatch')
class PaymentCallbackView(View):
    def post(self, request):
        try:
            print("=== Payment Callback Received ===")
            data = json.loads(request.body)
            print("Callback data:", json.dumps(data, indent=2))
            
            # Extract payment details
            razorpay_payment_id = data.get('razorpay_payment_id')
            razorpay_order_id = data.get('razorpay_order_id')
            razorpay_signature = data.get('razorpay_signature')
            
            print(f"Payment details:")
            print(f"  Payment ID: {razorpay_payment_id}")
            print(f"  Order ID: {razorpay_order_id}")
            print(f"  Signature: {razorpay_signature}")
            
            # Verify payment signature
            if self.verify_payment_signature(razorpay_order_id, razorpay_payment_id, razorpay_signature):
                print("Payment signature verified successfully")
                
                # Create payment record
                booking_data = data.get('booking_data', {})
                selected_item = data.get('selected_item', {})
                
                print("Booking data:", json.dumps(booking_data, indent=2))
                print("Selected item:", json.dumps(selected_item, indent=2))
                
                # Get event if exists
                event = None
                if selected_item.get('id'):
                    try:
                        event = Event.objects.get(id=selected_item['id'])
                        print(f"Found event: {event}")
                    except Event.DoesNotExist:
                        print(f"Event with ID {selected_item.get('id')} not found")
                
                # Parse booking date safely
                booking_date = None
                date_str = booking_data.get('date')
                if date_str:
                    try:
                        print(f"Parsing date: {date_str}")
                        # Try parsing different date formats
                        if '/' in date_str:
                            # Format: DD/MM/YYYY or MM/DD/YYYY
                            date_parts = date_str.split('/')
                            if len(date_parts) == 3:
                                # Assume DD/MM/YYYY format
                                booking_date = datetime.strptime(date_str, '%d/%m/%Y').date()
                        elif '-' in date_str:
                            # Format: YYYY-MM-DD
                            booking_date = datetime.strptime(date_str, '%Y-%m-%d').date()
                        else:
                            # Try other common formats
                            try:
                                booking_date = datetime.strptime(date_str, '%Y-%m-%d').date()
                            except:
                                booking_date = datetime.strptime(date_str, '%d/%m/%Y').date()
                        print(f"Parsed date: {booking_date}")
                    except Exception as e:
                        print(f"Error parsing date '{date_str}': {str(e)}")
                        booking_date = None
                
                # Reject past dates (booking must be today or future). Allow None (immediate booking) -> set to today.
                from datetime import date as _date
                if booking_date and booking_date < _date.today():
                    return JsonResponse({'success': False, 'error': 'Past date bookings are not allowed'}, status=400)
                if booking_date is None:
                    booking_date = _date.today()

                payment = Payment.objects.create(
                    razorpay_payment_id=razorpay_payment_id,
                    razorpay_order_id=razorpay_order_id,
                    razorpay_signature=razorpay_signature,
                    event=event,
                    service_mode=booking_data.get('serviceMode', 'mandir'),
                    selected_puja=booking_data.get('selectedPuja', ''),
                    customer_name=booking_data.get('name', ''),
                    customer_email=booking_data.get('email', ''),
                    customer_phone=booking_data.get('phoneNumber', ''),
                    booking_date=booking_date,
                    booking_time=booking_data.get('time'),
                    amount=data.get('amount', 0) / 100,  # Convert from paise to rupees
                    status='completed'
                )
                
                print(f"Payment record created: {payment.id}")
                # Update temple revenue immediately
                try:
                    if payment.event and payment.event.temple:
                        payment.event.temple.calculate_total_revenue()
                except Exception as _rev_err:
                    print('Revenue update error:', _rev_err)
                
                return JsonResponse({
                    'success': True,
                    'message': 'Payment successful',
                    'payment_id': payment.id
                })
            else:
                print("Payment signature verification failed")
                return JsonResponse({
                    'success': False,
                    'error': 'Invalid payment signature'
                }, status=400)
                
        except json.JSONDecodeError as e:
            print(f"JSON decode error: {str(e)}")
            return JsonResponse({
                'success': False,
                'error': 'Invalid JSON data'
            }, status=400)
        except Exception as e:
            print(f"Payment callback error: {str(e)}")
            print(f"Error type: {type(e)}")
            import traceback
            traceback.print_exc()
            return JsonResponse({
                'success': False,
                'error': str(e)
            }, status=400)
    
    def verify_payment_signature(self, order_id, payment_id, signature):
        """Verify Razorpay payment signature"""
        try:
            # Generate signature
            message = f"{order_id}|{payment_id}"
            generated_signature = hmac.new(
                RAZORPAY_KEY_SECRET.encode(),
                message.encode(),
                hashlib.sha256
            ).hexdigest()
            
            return hmac.compare_digest(generated_signature, signature)
        except Exception:
            return False

@method_decorator(csrf_exempt, name='dispatch')
class PaymentListView(View):
    def get(self, request):
        try:
            payments = Payment.objects.all().values(
                    'id', 'razorpay_payment_id', 'customer_name', 'customer_phone', 'selected_puja',
                    'amount', 'status', 'created_at', 'service_mode', 'booking_date', 'booking_time',
                    'meet_url', 'meet_started', 'meeting_start_time', 'meeting_end_time'
            )
            return JsonResponse({
                'success': True,
                'payments': list(payments)
            })
        except Exception as e:
            return JsonResponse({
                'success': False,
                'error': str(e)
            }, status=400)

@api_view(['GET'])
def get_user_bookings(request):
    """Get booking history for a user"""
    user_phone = request.GET.get('phone')
    
    if not user_phone:
        return Response({'error': 'Phone number is required'}, status=400)
    
    try:
        bookings = Payment.objects.filter(
            customer_phone=user_phone
        ).select_related('event', 'event__temple').values(
            'id', 'event__title', 'event__temple__name', 'amount', 
            'status', 'created_at', 'event__duration', 'event__time',
            'meet_url', 'meet_started', 'meeting_start_time', 'meeting_end_time'
        ).order_by('-created_at')

        formatted_bookings = []
        for booking in bookings:
            formatted_bookings.append({
                'id': booking['id'],
                'event_title': booking['event__title'],
                'temple_name': booking['event__temple__name'],
                'amount': str(booking['amount']),
                'status': booking['status'],
                'booking_date': booking['created_at'],
                'event_date': booking['event__duration'],  # duration field contains date info
                'event_time': booking['event__time'],
                'meet_url': booking.get('meet_url'),
                'meet_started': booking.get('meet_started'),
                'meeting_start_time': booking.get('meeting_start_time'),
                'meeting_end_time': booking.get('meeting_end_time')
            })

        return Response(formatted_bookings)
    except Exception as e:
        return Response({'error': str(e)}, status=400)

@api_view(['GET'])
def get_temple_bookings(request, temple_id):
    """Get all bookings for a specific temple"""
    try:
        from temples.models import Temple
        temple = get_object_or_404(Temple, id=temple_id, is_active=True)
        
        bookings = Payment.objects.filter(
            event__temple=temple
        ).select_related('event').values(
            'id', 'event__title', 'customer_name', 'customer_phone',
            'amount', 'status', 'created_at', 'event__duration', 'event__time',
            'meet_url', 'meet_started', 'meeting_start_time', 'meeting_end_time'
        ).order_by('-created_at')
        
        return Response({
            'temple': {
                'id': temple.id,
                'name': temple.name
            },
            'bookings': list(bookings)
        })
    except Exception as e:
        return Response({'error': str(e)}, status=400)

@api_view(['GET'])
def get_all_bookings(request):
    """Get all bookings across all temples (for super admin)"""
    try:
        bookings = Payment.objects.all().select_related('event', 'event__temple').values(
            'id', 'event__title', 'event__temple__name', 'customer_name', 
            'customer_phone', 'amount', 'status', 'created_at', 
            'event__duration', 'event__time', 'meet_url', 'meet_started', 'meeting_start_time', 'meeting_end_time'
        ).order_by('-created_at')

        formatted_bookings = []
        for booking in bookings:
            formatted_bookings.append({
                'id': booking['id'],
                'event_title': booking['event__title'],
                'temple_name': booking['event__temple__name'],
                'customer_name': booking['customer_name'],
                'customer_phone': booking['customer_phone'],
                'amount': str(booking['amount']),
                'status': booking['status'],
                'booking_date': booking['created_at'],
                'event_date': booking['event__duration'],
                'event_time': booking['event__time'],
                'meet_url': booking.get('meet_url'),
                'meet_started': booking.get('meet_started'),
                'meeting_start_time': booking.get('meeting_start_time'),
                'meeting_end_time': booking.get('meeting_end_time')
            })

        return Response(formatted_bookings)
    except Exception as e:
        return Response({'error': str(e)}, status=400)

@api_view(['POST'])
def confirm_payment(request):
    """Confirm payment and update booking status"""
    data = request.data
    
    try:
        payment = get_object_or_404(Payment, id=data.get('payment_id'))
        payment.status = 'completed'
        payment.razorpay_payment_id = data.get('razorpay_payment_id', '')
        payment.save()
        
        # Update temple revenue
        if payment.event and payment.event.temple:
            payment.event.temple.calculate_total_revenue()
        
        return Response({
            'success': True,
            'message': 'Payment confirmed successfully'
        })
    except Exception as e:
        return Response({'error': str(e)}, status=400)


@api_view(['POST'])
def start_meet(request, booking_id):
    """Minimal endpoint to mark a booking/Payment as meet started and optionally set a meet_url.
    Backend can integrate with Zoom or return a preconfigured URL. This simple implementation
    marks the booking live and returns the meet_url if present.
    """
    try:
        payment = get_object_or_404(Payment, id=booking_id)
        # Accept optional youtube_url in POST body to mark a YouTube live stream for this booking.
        # If provided, we'll sanitize common YouTube URLs into an embeddable URL and save it.
        data = request.data if hasattr(request, 'data') else {}
        youtube_url = None
        try:
            # request.data may be a QueryDict or dict
            youtube_url = data.get('youtube_url') if isinstance(data, dict) else None
        except Exception:
            youtube_url = None

        payment.meet_started = True
    # Prefer a provided YouTube URL and convert common formats to an embed URL.
        # If no youtube_url is provided, clear any non-YouTube (eg. Zoom) meet_url so
        # the frontend will not try to open Zoom.
        from datetime import datetime as _dt
        if youtube_url:
            url = youtube_url.strip()
            embed_url = ''
            # handle watch?v=VIDEO_ID
            if 'youtube.com/watch' in url and 'v=' in url:
                try:
                    import urllib.parse as _up
                    parsed = _up.urlparse(url)
                    qs = _up.parse_qs(parsed.query)
                    vid = qs.get('v', [None])[0]
                    if vid:
                        embed_url = f'https://www.youtube.com/embed/{vid}'
                except Exception:
                    embed_url = url
            elif 'youtu.be/' in url:
                try:
                    vid = url.rstrip('/').split('/')[-1]
                    embed_url = f'https://www.youtube.com/embed/{vid}'
                except Exception:
                    embed_url = url
            elif 'youtube.com/embed/' in url:
                embed_url = url
            else:
                embed_url = url

            payment.meet_url = embed_url
            payment.meeting_start_time = _dt.now()
        else:
            # No YouTube URL provided -> clear any existing non-YouTube URL so UI doesn't open external provider
            payment.meet_url = ''
            if not payment.meeting_start_time:
                payment.meeting_start_time = _dt.now()

        payment.save()

        return Response({
            'success': True,
            'meet_url': payment.meet_url,
            'meet_started': payment.meet_started,
            'meeting_start_time': payment.meeting_start_time,
            'meeting_end_time': payment.meeting_end_time
        })
    except Exception as e:
        return Response({'error': str(e)}, status=400)


@api_view(['POST'])
def end_meet(request, booking_id):
    """Mark the specified booking as meeting ended. This will set meet_started=False and meeting_end_time to now.
    The meet_url is preserved so users can watch the recording/replay after the event."""
    try:
        payment = get_object_or_404(Payment, id=booking_id)
        from datetime import datetime as _dt
        payment.meet_started = False
        payment.meeting_end_time = _dt.now()
        # Mark booking as completed so it appears in past/completed lists for users
        try:
            payment.status = 'completed'
        except Exception:
            pass
        # Do not clear meet_url so replay remains available
        payment.save()
        return Response({'success': True, 'meet_started': payment.meet_started, 'meeting_end_time': payment.meeting_end_time})
    except Exception as e:
        return Response({'error': str(e)}, status=400)

@api_view(['GET'])
def temple_revenues(request):
    """Return total completed payment revenue per temple.
    Response structure: [{id, name, total_revenue}]
    """
    try:
        temples = Temple.objects.filter(is_active=True).values('id','name','total_revenue')
        results = [
            {
                'id': t['id'],
                'name': t['name'],
                'total_revenue': float(t['total_revenue'] or 0)
            } for t in temples
        ]
        return Response({'temples': results})
    except Exception as e:
        return Response({'error': str(e)}, status=400)
