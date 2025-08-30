from django.urls import path
from . import zoom_views

app_name = 'zoom'

urlpatterns = [
    path('generate-signature/', zoom_views.generate_signature, name='generate_signature'),
    path('start-meeting/<int:payment_id>/', zoom_views.start_meeting, name='start_meeting'),
    path('end-meeting/<int:payment_id>/', zoom_views.end_meeting, name='end_meeting'),
    path('meeting-status/<int:payment_id>/', zoom_views.meeting_status, name='meeting_status'),
]
