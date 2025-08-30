from django.core.management.base import BaseCommand
from temples.models import Temple

class Command(BaseCommand):
    help = 'Add sample temple data to the database'

    def handle(self, *args, **options):
        # Sample temple data
        temples_data = [
            {
                'name': 'Shree Mahavir Swami Digambar Temple',
                'image_url': 'https://example.com/temple1.jpg',
                'online': True,
                'offline': True,
                'distance': '2.5 km',
                'timing': '6:00 AM - 9:00 PM',
                'address': 'Temple Road, City Center'
            },
            {
                'name': 'Shri Parshvanath Jain Temple',
                'image_url': 'https://example.com/temple2.jpg',
                'online': True,
                'offline': False,
                'distance': '1.8 km',
                'timing': '5:30 AM - 8:30 PM',
                'address': 'Gandhi Nagar, Main Street'
            },
            {
                'name': 'Shri Adinath Jain Temple',
                'image_url': 'https://example.com/temple3.jpg',
                'online': False,
                'offline': True,
                'distance': '3.2 km',
                'timing': '6:30 AM - 7:30 PM',
                'address': 'Old City, Heritage Lane'
            }
        ]

        for temple_data in temples_data:
            temple, created = Temple.objects.get_or_create(
                name=temple_data['name'],
                defaults=temple_data
            )
            if created:
                self.stdout.write(
                    self.style.SUCCESS(f'Successfully created temple: {temple.name}')
                )
            else:
                self.stdout.write(
                    self.style.WARNING(f'Temple already exists: {temple.name}')
                )

        self.stdout.write(self.style.SUCCESS('Temple data population completed!'))
