#!/usr/bin/env python3
"""
Add a booking for the "Afternoon Aarti" event for phone 2222222222.
Usage: from the repo root run (PowerShell):
    python backend\scripts\add_booking.py

The script will:
- bootstrap Django (using `temple_api.settings`)
- find or create an Event titled 'Afternoon Aarti' (address 'Andheri(W), Near juhu', time '15:30', price 500)
- create a Payment record for customer_phone '2222222222' linking to that event (idempotent)
"""
import os
import sys
from decimal import Decimal
from datetime import date

# Ensure backend package is on path
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # backend/
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'temple_api.settings')

try:
    import django
    django.setup()
except Exception as e:
    print('Failed to setup Django. Are you running from the project root and is the virtualenv active?')
    raise

from events.models import Event
from temples.models import Temple
from payments.models import Payment

PHONE = '2222222222'
EVENT_TITLE = 'Afternoon Aarti'
EVENT_ADDRESS = 'Andheri(W), Near juhu'
EVENT_TIME = '15:30'
EVENT_PRICE = Decimal('500.00')
BOOKING_DATE = date.today()
BOOKING_TIME = EVENT_TIME

# Try to find a temple by a matching address or name containing Andheri
temple = Temple.objects.filter(address__icontains='Andheri').first()
if temple:
    print(f'Found temple: {temple.name} (id={temple.id})')
else:
    print('No temple matched by address; the event will be created without a temple link.')

# Find or create the event
event_qs = Event.objects.filter(title__icontains=EVENT_TITLE, time__icontains=EVENT_TIME)
event = event_qs.first()
if event:
    print(f'Found existing event: {event.title} (id={event.id})')
else:
    event = Event.objects.create(
        title=EVENT_TITLE,
        note='Added by script',
        address=EVENT_ADDRESS,
        duration=str(BOOKING_DATE),
        time=EVENT_TIME,
        price=EVENT_PRICE,
        online_available=False,
        offline_available=True,
        creator_phone='script',
        temple=temple if temple else None,
    )
    print(f'Created event: {event.title} (id={event.id})')

# Idempotent create: if a Payment for this phone + event + amount exists today, skip
existing = Payment.objects.filter(customer_phone=PHONE, event=event, amount=EVENT_PRICE, booking_date=BOOKING_DATE).first()
if existing:
    print(f'Booking already exists (Payment id={existing.id}) for phone {PHONE} on {BOOKING_DATE}')
else:
    p = Payment.objects.create(
        event=event,
        service_mode='mandir',
        selected_puja=event.title,
        customer_name='Auto',
        customer_email='',
        customer_phone=PHONE,
        booking_date=BOOKING_DATE,
        booking_time=BOOKING_TIME,
        amount=EVENT_PRICE,
        currency='INR',
        status='completed',
    )
    print(f'Created booking Payment id={p.id} for phone {PHONE} amount {EVENT_PRICE} on {BOOKING_DATE}')

print('Done.')
