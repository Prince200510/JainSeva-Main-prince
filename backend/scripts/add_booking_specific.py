#!/usr/bin/env python3
"""
Create or update a booking (Payment) for the event matching 'Afternoon' for customer phone 8652095788.
Sets customer_name to 'dev patel', booking_date to today, and razorpay_payment_id to a generated txn id.
Run from repo root:
    python backend\scripts\add_booking_specific.py
"""
import os
import sys
from decimal import Decimal
from datetime import date
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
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
from payments.models import Payment

PHONE = '8652095788'
NAME = 'dev patel'
BOOKING_DATE = date.today()

# Find an event matching 'Afternoon' (case-insensitive)
event = Event.objects.filter(title__icontains='afternoon').first()
if not event:
    # Try fallback for 'aarti' or generic match
    event = Event.objects.filter(title__icontains='aarti').first()

if event:
    print(f'Using event: {event.title} (id={event.id})')
    price = event.price if getattr(event, 'price', None) else Decimal('456.00')
    event_time = event.time or '15:30'
else:
    print('No matching event found; creating a placeholder event named "Afternoon arti"')
    event = Event.objects.create(
        title='Afternoon arti',
        note='Created by script',
        address='andheri(w), near station road',
        duration=str(BOOKING_DATE),
        time='16:45',
        price=Decimal('456.00'),
        online_available=False,
        offline_available=True,
        creator_phone='script',
    )
    price = event.price
    event_time = event.time

# Generate a transaction id
txn = f'TXN{int(time.time())}'

# Idempotent: find existing payment for this phone + event + date
existing = Payment.objects.filter(customer_phone=PHONE, event=event, booking_date=BOOKING_DATE).first()
if existing:
    print(f'Found existing Payment id={existing.id} - updating with name and txn')
    existing.customer_name = NAME
    existing.customer_phone = PHONE
    existing.booking_time = event_time
    existing.amount = price
    existing.status = 'completed'
    existing.razorpay_payment_id = txn
    existing.save()
    print(f'Updated Payment id={existing.id} with txn={txn}')
else:
    p = Payment.objects.create(
        event=event,
        service_mode='mandir',
        selected_puja=event.title,
        customer_name=NAME,
        customer_email='',
        customer_phone=PHONE,
        booking_date=BOOKING_DATE,
        booking_time=event_time,
        amount=price,
        currency='INR',
        status='completed',
        razorpay_payment_id=txn,
    )
    print(f'Created Payment id={p.id} for phone {PHONE} amount {price} txn={txn}')

print('Done.')
