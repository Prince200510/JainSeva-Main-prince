import jwt
import time
import requests
from datetime import datetime, timedelta
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from django.utils.decorators import method_decorator
from django.views import View
from django.conf import settings
import json
from payments.models import Payment

# Zoom Configuration (should be in environment variables)
ZOOM_API_KEY = getattr(settings, 'ZOOM_API_KEY', 'YOUR_ZOOM_API_KEY')
ZOOM_API_SECRET = getattr(settings, 'ZOOM_API_SECRET', 'YOUR_ZOOM_API_SECRET')
ZOOM_SDK_KEY = getattr(settings, 'ZOOM_SDK_KEY', 'YOUR_ZOOM_SDK_KEY')
ZOOM_SDK_SECRET = getattr(settings, 'ZOOM_SDK_SECRET', 'YOUR_ZOOM_SDK_SECRET')

def get_zoom_access_token():
    """Get OAuth access token for Server-to-Server app"""
    try:
        auth_url = "https://zoom.us/oauth/token"
        
        data = {
            'grant_type': 'account_credentials',
            'account_id': getattr(settings, 'ZOOM_ACCOUNT_ID', 'YOUR_ACCOUNT_ID')
        }
        
        headers = {
            'Authorization': f'Basic {jwt.utils.base64url_encode(f"{ZOOM_API_KEY}:{ZOOM_API_SECRET}".encode()).decode()}',
            'Content-Type': 'application/x-www-form-urlencoded'
        }
        
        response = requests.post(auth_url, data=data, headers=headers)
        
        if response.status_code == 200:
            return response.json()['access_token']
        else:
            print(f"Failed to get access token: {response.text}")
            return None
            
    except Exception as e:
        print(f"Error getting access token: {e}")
        return None

def generate_sdk_signature(meeting_number, role):
    """Generate SDK signature for joining meetings"""
    payload = {
        'iss': ZOOM_SDK_KEY,
        'alg': 'HS256',
        'aud': 'zoom',
        'appKey': ZOOM_SDK_KEY,
        'tokenExp': int(time.time() + 3600),  # Token expires in 1 hour
        'meetingNumber': str(meeting_number),
        'role': str(role)
    }
    return jwt.encode(payload, ZOOM_SDK_SECRET, algorithm='HS256')

@csrf_exempt
@require_http_methods(["POST"])
def generate_signature(request):
    """Generate Zoom SDK signature for meeting participation"""
    try:
        data = json.loads(request.body)
        meeting_number = data.get('meeting_number')
        role = data.get('role', 0)  # 0 for attendee, 1 for host
        
        if not meeting_number:
            return JsonResponse({'error': 'Meeting number is required'}, status=400)
        
        signature = generate_sdk_signature(meeting_number, role)
        
        return JsonResponse({
            'signature': signature,
            'sdk_key': ZOOM_SDK_KEY
        })
        
    except Exception as e:
        return JsonResponse({'error': str(e)}, status=500)

@csrf_exempt
@require_http_methods(["POST"])
def start_meeting(request, payment_id):
    """Start a Zoom meeting for a specific payment/booking"""
    try:
        # Get the payment/booking
        payment = Payment.objects.get(id=payment_id)
        
        # Check if meeting already exists
        if payment.zoom_meeting_id:
            return JsonResponse({
                'meeting_id': payment.zoom_meeting_id,
                'meeting_password': payment.zoom_meeting_password,
                'meeting_url': payment.zoom_meeting_url
            })
        
        # Create new Zoom meeting
        access_token = get_zoom_access_token()
        
        if not access_token:
            return JsonResponse({'error': 'Failed to authenticate with Zoom'}, status=500)
        
        headers = {
            'Authorization': f'Bearer {access_token}',
            'Content-Type': 'application/json'
        }
        
        meeting_data = {
            'topic': f'Temple Event: {payment.selected_puja}',
            'type': 1,  # Instant meeting
            'duration': 120,  # 2 hours duration
            'timezone': 'Asia/Kolkata',
            'password': f'temple{payment.id}',
            'settings': {
                'host_video': True,
                'participant_video': False,
                'cn_meeting': False,
                'in_meeting': False,
                'join_before_host': False,
                'mute_upon_entry': True,
                'watermark': False,
                'use_pmi': False,
                'approval_type': 2,  # No registration required
                'audio': 'both',
                'auto_recording': 'none',
                'enforce_login': False,
                'waiting_room': False
            }
        }
        
        # Create meeting via Zoom API
        response = requests.post(
            'https://api.zoom.us/v2/users/me/meetings',
            headers=headers,
            json=meeting_data
        )
        
        if response.status_code == 201:
            meeting_info = response.json()
            
            # Save meeting details to payment (also set common fields expected by frontend)
            payment.zoom_meeting_id = str(meeting_info['id'])
            payment.zoom_meeting_url = meeting_info.get('join_url')
            payment.zoom_meeting_password = meeting_info.get('password')
            payment.zoom_start_url = meeting_info.get('start_url')
            # Also populate fallback fields the frontend expects
            payment.meet_url = meeting_info.get('join_url')
            payment.meet_started = True
            payment.meeting_start_time = datetime.now()
            payment.save()
            
            return JsonResponse({
                'success': True,
                'meeting_id': payment.zoom_meeting_id,
                'meeting_password': payment.zoom_meeting_password,
                'meeting_url': payment.zoom_meeting_url,
                'start_url': payment.zoom_start_url,
                'meet_url': payment.meet_url,
                'meet_started': payment.meet_started
            })
        else:
            return JsonResponse({
                'error': 'Failed to create Zoom meeting',
                'details': response.text
            }, status=500)
            
    except Payment.DoesNotExist:
        return JsonResponse({'error': 'Booking not found'}, status=404)
    except Exception as e:
        return JsonResponse({'error': str(e)}, status=500)

@csrf_exempt
@require_http_methods(["POST"])
def end_meeting(request, payment_id):
    """End a Zoom meeting for a specific payment/booking"""
    try:
        payment = Payment.objects.get(id=payment_id)
        
        if not payment.zoom_meeting_id:
            return JsonResponse({'error': 'No active meeting found'}, status=404)
        
        # End meeting via Zoom API
        access_token = get_zoom_access_token()
        
        if not access_token:
            return JsonResponse({'error': 'Failed to authenticate with Zoom'}, status=500)
            
        headers = {
            'Authorization': f'Bearer {access_token}',
            'Content-Type': 'application/json'
        }
        
        response = requests.patch(
            f'https://api.zoom.us/v2/meetings/{payment.zoom_meeting_id}/status',
            headers=headers,
            json={'action': 'end'}
        )
        
        # Update payment status regardless of API response
        payment.meeting_started = False
        payment.save()
        
        return JsonResponse({
            'success': True,
            'message': 'Meeting ended successfully'
        })
        
    except Payment.DoesNotExist:
        return JsonResponse({'error': 'Booking not found'}, status=404)
    except Exception as e:
        return JsonResponse({'error': str(e)}, status=500)

@require_http_methods(["GET"])
def meeting_status(request, payment_id):
    """Get meeting status for a specific payment/booking"""
    try:
        payment = Payment.objects.get(id=payment_id)
        
        return JsonResponse({
            'meeting_started': payment.meeting_started,
            'meeting_id': payment.zoom_meeting_id,
            'meeting_url': payment.zoom_meeting_url,
            'meeting_start_time': payment.meeting_start_time.isoformat() if payment.meeting_start_time else None
        })
        
    except Payment.DoesNotExist:
        return JsonResponse({'error': 'Booking not found'}, status=404)
    except Exception as e:
        return JsonResponse({'error': str(e)}, status=500)
