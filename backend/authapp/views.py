
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.decorators import api_view
from django.shortcuts import get_object_or_404
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator
from django.db import models
from .models import CustomUser, OTP
from temples.models import Temple
from events.models import Event
import json

import os, random
from django.utils import timezone
from datetime import timedelta
from twilio.rest import Client
from django.conf import settings

OTP_EXPIRY_MINUTES = int(os.getenv('OTP_EXPIRY_MINUTES', '10'))
MASTER_TEST_OTP = '111111'  

def send_whatsapp_otp(phone: str, code: str):
    """Send OTP via WhatsApp using Twilio. Returns (success, info_string). Tries template first then plain body."""
    account_sid = os.getenv('TWILIO_ACCOUNT_SID')
    auth_token = os.getenv('TWILIO_AUTH_TOKEN')
    from_whatsapp = os.getenv('TWILIO_WHATSAPP_FROM')
    template_sid = os.getenv('TWILIO_OTP_TEMPLATE_SID') 
    if not all([account_sid, auth_token, from_whatsapp]):
        return False, 'Twilio env vars missing'
    try:
        client = Client(account_sid, auth_token)
        to = f'whatsapp:+91{phone}' if not phone.startswith('+') else f'whatsapp:{phone}'
        msg = None
    
        if template_sid:
            try:
                msg = client.messages.create(
                    from_=from_whatsapp,
                    content_sid=template_sid,
                    content_variables=json.dumps({"1": code, "2": str(OTP_EXPIRY_MINUTES)}),
                    to=to
                )
            except Exception as te:
               
                body = f"Your JainSeva OTP is {code}. It expires in {OTP_EXPIRY_MINUTES} minutes."
                msg = client.messages.create(from_=from_whatsapp, body=body, to=to)
                return True, f"Fallback body sent (template error: {te})"
        else:
            body = f"Your JainSeva OTP is {code}. It expires in {OTP_EXPIRY_MINUTES} minutes."
            msg = client.messages.create(from_=from_whatsapp, body=body, to=to)
        return True, msg.sid
    except Exception as e:
        if settings.DEBUG:
            print('Twilio OTP send error:', e)
        return False, str(e)

class RequestOTPView(APIView):
    def post(self, request):
        mobile = request.data.get('mobile', '').replace('+91','').strip()
        if not mobile or not mobile.isdigit() or len(mobile) != 10:
            return Response({'error': 'Valid 10-digit mobile number required.'}, status=status.HTTP_400_BAD_REQUEST)
    
        code = f"{random.randint(0,999999):06d}"
        expires_at = timezone.now() + timedelta(minutes=OTP_EXPIRY_MINUTES)
        otp_obj = OTP.objects.create(phone=mobile, code=code, expires_at=expires_at)
        sent, info = send_whatsapp_otp(mobile, code)
        return Response({
            'success': True,
            'message': 'OTP sent via WhatsApp' if sent else 'OTP generated (sending failed)',
            'sending_status': 'sent' if sent else 'failed',
            'reference': otp_obj.id,
            'expires_in_minutes': OTP_EXPIRY_MINUTES,
            **({'twilio_info': info} if settings.DEBUG else {})
        }, status=status.HTTP_200_OK)

class VerifyOTPView(APIView):
    def post(self, request):
        mobile = request.data.get('mobile', '').replace('+91','').strip()
        code = request.data.get('otp','').strip()
        if not mobile or not code:
            return Response({'error': 'Mobile and OTP required.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            otp_record = OTP.objects.filter(phone=mobile, verified=False).order_by('-created_at').first()
            using_master = (code == MASTER_TEST_OTP)
            if not otp_record and not using_master:
                return Response({'success': False, 'message': 'OTP not found. Request a new one.'}, status=400)
            if otp_record and otp_record.is_expired() and not using_master:
                return Response({'success': False, 'message': 'OTP expired. Request a new one.'}, status=400)
            if otp_record and not using_master:
                otp_record.attempts += 1
                if otp_record.code != code:
                    otp_record.save()
                    return Response({'success': False, 'message': 'Invalid OTP.'}, status=400)
                otp_record.verified = True
                otp_record.save()
        
            user, _ = CustomUser.objects.get_or_create(phone=mobile, defaults={'name': f'User {mobile}', 'role': 'user'})
            return Response({'success': True, 'message': 'OTP verified.', 'user': {'phone': user.phone, 'role': user.role, 'name': user.name}}, status=200)
        except Exception as e:
            return Response({'success': False, 'message': str(e)}, status=400)

@api_view(['POST'])
def create_super_admin(request):
    """Create the first super admin"""
    data = request.data
    
   
    if CustomUser.objects.filter(role='super_admin').exists():
        return Response({'error': 'Super admin already exists'}, status=status.HTTP_400_BAD_REQUEST)
    
    try:
        super_admin = CustomUser.objects.create(
            phone=data['phone'],
            name=data['name'],
            email=data.get('email', ''),
            role='super_admin'
        )
        return Response({
            'success': True,
            'message': 'Super admin created successfully',
            'user': {
                'id': super_admin.id,
                'name': super_admin.name,
                'phone': super_admin.phone,
                'role': super_admin.role
            }
        })
    except Exception as e:
        return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

@api_view(['POST'])
def initialize_system(request):
    """Initialize system with default super admin if none exists"""
    try:

        if CustomUser.objects.filter(role='super_admin').exists():
            super_admin = CustomUser.objects.filter(role='super_admin').first()
            return Response({
                'message': 'Super admin already exists',
                'super_admin': {
                    'phone': super_admin.phone,
                    'name': super_admin.name,
                    'role': super_admin.role
                }
            })
        
        
        super_admin = CustomUser.objects.create(
            phone='9999999999',
            name='Super Admin',
            email='admin@temple.com',
            role='super_admin'
        )
        
        return Response({
            'success': True,
            'message': 'System initialized with default super admin',
            'super_admin': {
                'phone': super_admin.phone,
                'name': super_admin.name,
                'role': super_admin.role
            }
        })
    except Exception as e:
        return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

@csrf_exempt
@api_view(['POST'])
def create_temple(request):
    """Super admin creates temple"""
    data = request.data
    
    try:
       
        super_admin = get_object_or_404(CustomUser, phone=data.get('super_admin_phone'), role='super_admin')
        
        temple = Temple.objects.create(
            name=data['name'],
            image_url=data.get('image_url', ''),
            online=data.get('online', False),
            offline=data.get('offline', True),
            distance=data.get('distance', ''),
            timing=data.get('timing', ''),
            address=data.get('address', ''),
            created_by=super_admin
        )
        
        return Response({
            'success': True,
            'message': 'Temple created successfully',
            'temple': {
                'id': temple.id,
                'name': temple.name,
                'address': temple.address,
                'timing': temple.timing
            }
        })
    except Exception as e:
        return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

@api_view(['POST'])
def create_event(request):
    """Sub admin creates event for their temple"""
    data = request.data
    
    try:
        
        sub_admin = get_object_or_404(CustomUser, phone=data.get('sub_admin_phone'), role='sub_admin')
        
        if not sub_admin.assigned_temple:
            return Response({'error': 'Sub admin is not assigned to any temple'}, status=status.HTTP_400_BAD_REQUEST)
        
        event = Event.objects.create(
            title=data['title'],
            note=data.get('note', ''),
            address=data.get('address', sub_admin.assigned_temple.address),
            date=data['date'],
            time=data.get('time', ''),
            price=data.get('price', 0),
            image_url=data.get('image_url', ''),
            online_available=data.get('online_available', True),
            offline_available=data.get('offline_available', True),
            creator_phone=sub_admin.phone,
            temple=sub_admin.assigned_temple,
            created_by=sub_admin,
            max_participants=data.get('max_participants', None)
        )
        
        return Response({
            'success': True,
            'message': 'Event created successfully',
            'event': {
                'id': event.id,
                'title': event.title,
                'temple': event.temple.name,
                'date': event.date,
                'price': str(event.price)
            }
        })
    except Exception as e:
        return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

@api_view(['GET'])
def get_temple_revenue(request, temple_id):
    """Get revenue details for a temple"""
    try:
        temple = get_object_or_404(Temple, id=temple_id)
        
       
        from payments.models import Payment
        payments = Payment.objects.filter(
            event__temple=temple
        ).order_by('-created_at')
       
        total_revenue = Payment.objects.filter(
            event__temple=temple,
            status='completed'
        ).aggregate(total=models.Sum('amount'))['total'] or 0
        
       
        temple.total_revenue = total_revenue
        temple.save()
        
        
        transactions = []
        for payment in payments:
            
            if payment.status == 'completed':
                display_status = 'Transferred to Mandir'
                status_color = 'success'
            elif payment.status == 'pending':
                display_status = 'Pending Transfer'  
                status_color = 'pending'
            elif payment.status == 'failed':
                display_status = 'Failed'
                status_color = 'failed'
            else:
                display_status = payment.get_status_display()
                status_color = 'default'
            
            transactions.append({
                'id': payment.id,
                'amount': float(payment.amount),
                'status': display_status,
                'original_status': payment.status,
                'description': f'{payment.selected_puja} - {payment.customer_name}',
                'customer_name': payment.customer_name,
                'customer_phone': payment.customer_phone,
                'event_title': payment.event.title if payment.event else 'N/A',
                'service_mode': payment.get_service_mode_display(),
                'created_at': payment.created_at.isoformat(),
                'date': payment.created_at.strftime('%d %b %y'),
                'booking_date': payment.booking_date.isoformat() if payment.booking_date else None,
                'booking_time': payment.booking_time,
                'razorpay_payment_id': payment.razorpay_payment_id,
                'status_color': status_color
            })
        
        return Response({
            'success': True,
            'temple': {
                'id': temple.id,
                'name': temple.name,
                'total_revenue': float(total_revenue),
                'address': temple.address,
                'timing': temple.timing,
                'online': temple.online,
                'offline': temple.offline
            },
            'total_revenue': float(total_revenue),
            'transactions': transactions,
            'summary': {
                'total_payments': payments.count(),
                'completed_payments': payments.filter(status='completed').count(),
                'pending_payments': payments.filter(status='pending').count(),
                'failed_payments': payments.filter(status='failed').count(),
            }
        })
    except Exception as e:
        return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

@api_view(['GET'])
def get_all_temples_revenue(request):
    """Super admin gets revenue from all temples"""
    try:
        super_admin_phone = request.GET.get('super_admin_phone')
        super_admin = get_object_or_404(CustomUser, phone=super_admin_phone, role='super_admin')
        
        temples = Temple.objects.filter(created_by=super_admin, is_active=True)
        temples_data = []
        
        for temple in temples:
            temple.calculate_total_revenue()
            temples_data.append({
                'id': temple.id,
                'name': temple.name,
                'total_revenue': str(temple.total_revenue),
                'sub_admin': temple.get_sub_admin().name if temple.get_sub_admin() else None
            })
        
        return Response({
            'temples': temples_data,
            'total_revenue': str(sum([float(t['total_revenue']) for t in temples_data]))
        })
    except Exception as e:
        return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

@api_view(['POST'])
def login(request):
    """Login for all users"""
    data = request.data
    phone = data.get('phone')
    
    try:
        user = CustomUser.objects.get(phone=phone, is_active=True)
        
        response_data = {
            'success': True,
            'user': {
                'id': user.id,
                'name': user.name,
                'phone': user.phone,
                'role': user.role,
                'email': user.email
            }
        }
        
        if user.is_sub_admin() and user.assigned_temple:
            response_data['user']['temple'] = {
                'id': user.assigned_temple.id,
                'name': user.assigned_temple.name
            }
        
        return Response(response_data)
    except CustomUser.DoesNotExist:
       
        user = CustomUser.objects.create(
            phone=phone,
            name=data.get('name', f'User {phone}'),
            email=data.get('email', ''),
            role='user'
        )
        
        return Response({
            'success': True,
            'message': 'New user created',
            'user': {
                'id': user.id,
                'name': user.name,
                'phone': user.phone,
                'role': user.role,
                'email': user.email
            }
        })
    except Exception as e:
        return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)




@api_view(['GET'])
def get_priest_by_phone(request):
    """Return priest/sub-admin details by phone for frontend display."""
    phone = request.GET.get('phone')
    if not phone:
        return Response({'error': 'phone required'}, status=status.HTTP_400_BAD_REQUEST)
    try:
        user = CustomUser.objects.get(phone=phone)
        data = {
            'id': user.id,
            'name': user.name,
            'phone': user.phone,
            'role': user.role,
            'dob': user.dob.isoformat() if user.dob else None,
            'years_experience': user.years_experience,
            'language': user.language,
            'photo': None,
            'assigned_temple': None
        }
        
        if getattr(user, 'photo', None) and hasattr(user.photo, 'url'):
            try:
                p = user.photo.url
                if not p.startswith('/') and not p.startswith('http'):
                    p = str(settings.MEDIA_URL).rstrip('/') + '/' + p.lstrip('/')
                data['photo'] = request.build_absolute_uri(p)
            except Exception:
                data['photo'] = user.photo.url
        elif getattr(user, 'image_url', None):
            data['photo'] = user.image_url
        
        if not data['photo'] and user.assigned_temple and getattr(user.assigned_temple, 'priest_photo', None):
            try:
                if user.assigned_temple.priest_photo and hasattr(user.assigned_temple.priest_photo, 'url'):
                    try:
                        p = user.assigned_temple.priest_photo.url
                        if not p.startswith('/') and not p.startswith('http'):
                            p = str(settings.MEDIA_URL).rstrip('/') + '/' + p.lstrip('/')
                        data['photo'] = request.build_absolute_uri(p)
                    except Exception:
                        data['photo'] = user.assigned_temple.priest_photo.url
            except Exception:
                pass

        if user.assigned_temple:
            t = user.assigned_temple
            data['assigned_temple'] = {
                'id': t.id,
                'name': t.name,
                'address': t.address,
                'timing': t.timing,
                'image_url': getattr(t, 'image_url', None),
                'priest_photo': None,
                'photo': None
            }
            try:
                if getattr(t, 'priest_photo', None) and hasattr(t.priest_photo, 'url'):
                    try:
                        p = t.priest_photo.url
                        if not p.startswith('/') and not p.startswith('http'):
                            p = str(settings.MEDIA_URL).rstrip('/') + '/' + p.lstrip('/')
                        data['assigned_temple']['priest_photo'] = request.build_absolute_uri(p)
                    except Exception:
                        data['assigned_temple']['priest_photo'] = t.priest_photo.url
            except Exception:
                pass
            try:
                if getattr(t, 'photo', None) and hasattr(t.photo, 'url'):
                    try:
                        p = t.photo.url
                        if not p.startswith('/') and not p.startswith('http'):
                            p = str(settings.MEDIA_URL).rstrip('/') + '/' + p.lstrip('/')
                        data['assigned_temple']['photo'] = request.build_absolute_uri(p)
                    except Exception:
                        data['assigned_temple']['photo'] = t.photo.url
            except Exception:
                pass
        return Response(data)
    except CustomUser.DoesNotExist:
        return Response({'error': 'priest not found'}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
def get_priest_by_temple(request, temple_id):
    """Return the priest/sub-admin assigned to a temple (if any)."""
    try:
        from temples.models import Temple
        try:
            t = Temple.objects.get(id=temple_id)
        except Temple.DoesNotExist:
            return Response({'error': 'temple not found'}, status=status.HTTP_404_NOT_FOUND)

        
        sub_admin = t.get_sub_admin() if hasattr(t, 'get_sub_admin') else None
        if sub_admin:
            user = sub_admin
        else:
            
            from .models import CustomUser
            user = CustomUser.objects.filter(assigned_temple=t, role__in=['sub_admin','admin']).first()

        if not user:
            
            data = {
                'id': None,
                'name': t.priest_name or None,
                'phone': None,
                'photo': None,
                'years_experience': getattr(t, 'years_experience', None),
                'language': getattr(t, 'priest_language', None) or None,
                'assigned_temple': {
                    'id': t.id,
                    'name': t.name,
                    'timing': t.timing,
                    'address': t.address,
                }
            }
            return Response(data)

        data = {
            'id': user.id,
            'name': user.name,
            'phone': user.phone,
            'role': user.role,
            'dob': user.dob.isoformat() if user.dob else None,
            'years_experience': user.years_experience,
            'language': user.language,
            'photo': None,
            'assigned_temple': None
        }
        if getattr(user, 'photo', None) and hasattr(user.photo, 'url'):
            data['photo'] = request.build_absolute_uri(user.photo.url)
        elif getattr(user, 'image_url', None):
            data['photo'] = user.image_url

        if user.assigned_temple:
            t = user.assigned_temple
            data['assigned_temple'] = {
                'id': t.id,
                'name': t.name,
                'address': t.address,
                'timing': t.timing,
                'image_url': getattr(t, 'image_url', None),
                'priest_photo': None,
                'photo': None
            }
            try:
                if getattr(t, 'priest_photo', None) and hasattr(t.priest_photo, 'url'):
                    try:
                        data['assigned_temple']['priest_photo'] = request.build_absolute_uri(t.priest_photo.url)
                    except Exception:
                        data['assigned_temple']['priest_photo'] = t.priest_photo.url
            except Exception:
                pass
            try:
                if getattr(t, 'photo', None) and hasattr(t.photo, 'url'):
                    try:
                        data['assigned_temple']['photo'] = request.build_absolute_uri(t.photo.url)
                    except Exception:
                        data['assigned_temple']['photo'] = t.photo.url
            except Exception:
                pass

        return Response(data)
    except Exception as e:
        return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)
SUPER_ADMIN_PHONE = '9999999999'

@csrf_exempt
@api_view(['POST'])
def get_user_role(request):
    """Get user role and details based on phone number"""
    try:
        data = json.loads(request.body)
        phone = data.get('phone', '').replace('+91', '').replace(' ', '').replace('-', '')
        
        if not phone:
            return Response({'error': 'Phone number is required'}, status=400)
        
        
        if phone == SUPER_ADMIN_PHONE:
            return Response({
                'role': 'super_admin',
                'phone': phone,
                'name': 'Super Admin',
                'temple': None,
                'permissions': ['view_all_temples', 'create_sub_admin', 'delete_sub_admin', 'manage_events']
            })
        
        
        try:
            user = CustomUser.objects.get(phone=phone, is_active=True)
            response_data = {
                'role': user.role,
                'phone': user.phone,
                'name': user.name,
                'email': user.email,
                'permissions': []
            }
            
            if user.role == 'sub_admin' and user.assigned_temple:
                response_data['temple'] = {
                    'id': user.assigned_temple.id,
                    'name': user.assigned_temple.name
                }
                response_data['permissions'] = ['view_assigned_temple', 'manage_temple_events']
            elif user.role == 'user':
                response_data['permissions'] = ['book_temples', 'view_bookings']
            
            return Response(response_data)
            
        except CustomUser.DoesNotExist:
            
            return Response({
                'role': 'user',
                'phone': phone,
                'name': f'User {phone}',
                'temple': None,
                'permissions': ['book_temples', 'view_bookings']
            })
            
    except Exception as e:
        return Response({'error': str(e)}, status=400)

@csrf_exempt
@api_view(['POST'])
def create_sub_admin(request):
    """Create a sub admin (only super admin can do this)"""
    try:
        data = json.loads(request.body)
        
        requester_phone = data.get('requester_phone', data.get('super_admin_phone', '')).replace('+91', '')
        
        
        if requester_phone != SUPER_ADMIN_PHONE:
            return Response({'error': 'Only super admin can create sub admins'}, status=403)
        
        phone = data.get('phone', '').replace('+91', '').replace(' ', '').replace('-', '')
        name = data.get('name')
        email = data.get('email', '')
        temple_id = data.get('temple_id')
        
        if not phone or not name or not temple_id:
            return Response({'error': 'Phone, name, and temple_id are required'}, status=400)
        
        # Check if phone is super admin phone
        if phone == SUPER_ADMIN_PHONE:
            return Response({'error': 'Cannot create sub admin with super admin phone number'}, status=400)
        
        # Get temple
        try:
            temple = Temple.objects.get(id=temple_id, is_active=True)
        except Temple.DoesNotExist:
            return Response({'error': 'Temple not found'}, status=404)
        
        # Create or update user as sub admin
        user, created = CustomUser.objects.update_or_create(
            phone=phone,
            defaults={
                'name': name,
                'email': email,
                'role': 'sub_admin',
                'assigned_temple': temple,
                'is_active': True
            }
        )
        
        return Response({
            'success': True,
            'message': f'Sub admin {"created" if created else "updated"} successfully',
            'user': {
                'phone': user.phone,
                'name': user.name,
                'email': user.email,
                'role': user.role,
                'temple': {
                    'id': temple.id,
                    'name': temple.name
                }
            }
        })
        
    except Exception as e:
        return Response({'error': str(e)}, status=400)

@api_view(['GET'])
def list_sub_admins(request):
    """List all active sub admins (super admin only)."""
    try:
        requester_phone = request.GET.get('requester_phone', '').replace('+91', '')
        if requester_phone != SUPER_ADMIN_PHONE:
            return Response({'error': 'Only super admin can list sub admins'}, status=403)
        sub_admins = CustomUser.objects.filter(role='sub_admin', is_active=True).select_related('assigned_temple')
        data = []
        for u in sub_admins:
            data.append({
                'phone': u.phone,
                'name': u.name,
                'email': u.email,
                'assigned_temple': u.assigned_temple.id if u.assigned_temple else None,
                'assigned_temple_name': u.assigned_temple.name if u.assigned_temple else None,
                'created_at': u.created_at.isoformat()
            })
        return Response(data)
    except Exception as e:
        return Response({'error': str(e)}, status=400)

@csrf_exempt
@api_view(['POST'])
def delete_sub_admin(request):
    """Soft delete (deactivate) a sub admin (super admin only)."""
    try:
        data = json.loads(request.body)
        requester_phone = data.get('requester_phone', '').replace('+91', '')
        phone_to_delete = data.get('phone', '').replace('+91', '')
        if requester_phone != SUPER_ADMIN_PHONE:
            return Response({'error': 'Only super admin can delete sub admins'}, status=403)
        if not phone_to_delete:
            return Response({'error': 'Phone number required'}, status=400)
        try:
            user = CustomUser.objects.get(phone=phone_to_delete, role='sub_admin')
            user.is_active = False
            user.save()
            return Response({'success': True, 'message': 'Sub admin deactivated'})
        except CustomUser.DoesNotExist:
            return Response({'error': 'Sub admin not found'}, status=404)
    except Exception as e:
        return Response({'error': str(e)}, status=400)
