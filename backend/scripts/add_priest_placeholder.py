#!/usr/bin/env python3
"""Create or update a Pandit (sub_admin) with sample details and print them.

Usage (run from repo root, PowerShell):
  python backend\scripts\add_priest_placeholder.py             # uses default phone 9653158177
  python backend\scripts\add_priest_placeholder.py --phone 8888888888 --name "New Pandit"

What it does:
  * Bootstraps Django
  * Ensures a Temple matching '--temple-name' (default: Krishna Temple) exists
  * Creates or updates a CustomUser with role=sub_admin and assigns that temple
  * Sets optional demographic fields (dob, years_experience, language) if provided or sensible defaults
  * Prints a concise JSON blob of the pandit + assigned temple so frontend devs can copy/use

Fields you can override via CLI flags:
  --phone, --name, --dob (YYYY-MM-DD), --experience (int), --language, --temple-name,
  --temple-address, --temple-timing
"""
import os
import sys
import argparse
import json
from datetime import date

# Make sure backend package is on path (this file is backend/scripts/*)
BACKEND_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_ROOT not in sys.path:
	sys.path.insert(0, BACKEND_ROOT)

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'temple_api.settings')

try:
	import django  # type: ignore
	django.setup()
except Exception as e:  # pragma: no cover - setup failure is printed
	print('Failed to setup Django (are you running from project root?)')
	raise

from authapp.models import CustomUser  # noqa: E402
from temples.models import Temple  # noqa: E402


def parse_args():
	p = argparse.ArgumentParser(description='Ensure a pandit (sub_admin) record exists with sample data.')
	p.add_argument('--phone', default='9653158177', help='Pandit phone (unique id)')
	p.add_argument('--name', default='Rajendra Prasad', help='Pandit name')
	p.add_argument('--dob', default='1995-07-07', help='DOB YYYY-MM-DD (used for age display)')
	p.add_argument('--experience', type=int, default=7, help='Years of experience')
	p.add_argument('--language', default='Sindhi', help='Primary language')
	p.add_argument('--temple-name', default='Krishna Temple', help='Temple name to attach')
	p.add_argument('--temple-address', default='Andheri(W), Near Juhu', help='Temple address')
	p.add_argument('--temple-timing', default='6:00AM-7:00PM', help='Temple timing string')
	return p.parse_args()


def ensure_temple(name: str, address: str, timing: str) -> Temple:
	t = Temple.objects.filter(name__iexact=name).first()
	if t:
		# update address/timing if changed (non-destructive)
		changed = False
		if address and t.address != address:
			t.address = address; changed = True
		if timing and t.timing != timing:
			t.timing = timing; changed = True
		if changed:
			t.save()
		return t
	# Create minimal temple
	return Temple.objects.create(
		name=name,
		address=address,
		timing=timing,
		online=False,
		offline=True,
		distance='',
	)


def main():
	args = parse_args()
	temple = ensure_temple(args.temple_name, args.temple_address, args.temple_timing)

	# Parse DOB
	dob_obj = None
	if args.dob:
		try:
			year, month, day = map(int, args.dob.split('-'))
			dob_obj = date(year, month, day)
		except Exception:
			print(f'Warning: invalid --dob {args.dob}; ignoring')

	user_defaults = {
		'name': args.name,
		'role': 'sub_admin',
		'assigned_temple': temple,
		'is_active': True,
		'dob': dob_obj,
		'years_experience': args.experience,
		'language': args.language,
	}
	user, created = CustomUser.objects.update_or_create(phone=args.phone, defaults=user_defaults)

	result = {
		'created': created,
		'pandit': {
			'id': user.id,
			'phone': user.phone,
			'name': user.name,
			'role': user.role,
			'dob': user.dob.isoformat() if user.dob else None,
			'years_experience': user.years_experience,
			'language': user.language,
		},
		'assigned_temple': {
			'id': temple.id,
			'name': temple.name,
			'address': temple.address,
			'timing': temple.timing,
			'image_url': temple.image_url,
		}
	}
	print(json.dumps(result, indent=2))
	print('\nDone.')


if __name__ == '__main__':  # pragma: no cover
	main()

