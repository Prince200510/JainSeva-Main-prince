#!/usr/bin/env python3
"""
Create or update a CustomUser as sub_admin with phone 2222222222 assigned to temple id 14.
Run from repo root:
    python backend\scripts\make_sub_admin.py
"""
import os
import sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'temple_api.settings')
try:
    import django
    django.setup()
except Exception as e:
    print('Failed to setup Django')
    raise

from authapp.models import CustomUser
from temples.models import Temple

PHONE = '2222222222'
NAME = 'Sub Admin'
TEMPLE_ID = 14

try:
    temple = Temple.objects.get(id=TEMPLE_ID)
    user, created = CustomUser.objects.update_or_create(
        phone=PHONE,
        defaults={
            'name': NAME,
            'role': 'sub_admin',
            'assigned_temple': temple,
            'is_active': True
        }
    )
    print(f'Sub-admin user ensured: phone={user.phone}, id={user.id}, assigned_temple={temple.id}')
    if created:
        print('User created')
    else:
        print('User updated')
except Temple.DoesNotExist:
    print(f'Temple id {TEMPLE_ID} not found. Cannot assign sub admin.')
except Exception as e:
    print('Error:', e)
    raise
