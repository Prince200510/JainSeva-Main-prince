from django.core.management.base import BaseCommand
from events.models import Event
from temples.models import Temple
from datetime import date, timedelta

class Command(BaseCommand):
    help = 'Add sample events linked to temples'

    def handle(self, *args, **options):
        # Get existing temples
        temples = Temple.objects.all()
        
        if not temples.exists():
            self.stdout.write(
                self.style.ERROR('No temples found. Please run populate_temples first.')
            )
            return

        # Sample events data
        events_data = [
            {
                'title': 'Morning Aarti',
                'note': 'Daily morning prayer service',
                'address': 'Temple Hall',
                'date': date.today() + timedelta(days=1),
                'time': '07:00',
                'price': 51.00,
                'online_available': True,
                'offline_available': True,
                'creator_phone': '9876543210'
            },
            {
                'title': 'Panchamrit Abhishek',
                'note': 'Special abhishek ceremony with panchamrit',
                'address': 'Main Sanctum',
                'date': date.today() + timedelta(days=3),
                'time': '18:00',
                'price': 151.00,
                'online_available': True,
                'offline_available': True,
                'creator_phone': '9876543210'
            },
            {
                'title': 'Panch Kalyanak Puja',
                'note': 'Celebration of five auspicious events in Tirthankara life',
                'address': 'Temple Complex',
                'date': date.today() + timedelta(days=7),
                'time': '10:00',
                'price': 501.00,
                'online_available': True,
                'offline_available': True,
                'creator_phone': '9876543210'
            },
            {
                'title': 'Evening Aarti',
                'note': 'Daily evening prayer service',
                'address': 'Temple Hall',
                'date': date.today() - timedelta(days=1),  # Past event
                'time': '19:00',
                'price': 51.00,
                'online_available': True,
                'offline_available': True,
                'creator_phone': '9876543210'
            }
        ]

        # Create events for each temple
        for temple in temples:
            for event_data in events_data:
                # Modify the event slightly for each temple
                modified_event_data = event_data.copy()
                modified_event_data['title'] = f"{event_data['title']} - {temple.name}"
                
                event, created = Event.objects.get_or_create(
                    title=modified_event_data['title'],
                    temple=temple,
                    defaults=modified_event_data
                )
                if created:
                    self.stdout.write(
                        self.style.SUCCESS(f'Successfully created event: {event.title}')
                    )
                else:
                    self.stdout.write(
                        self.style.WARNING(f'Event already exists: {event.title}')
                    )

        self.stdout.write(self.style.SUCCESS('Event data population completed!'))
