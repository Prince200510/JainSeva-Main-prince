from django.urls import path
from .views import EventListCreateAPIView, EventDeleteAPIView, get_all_events, get_temple_events, book_event

urlpatterns = [
    path('', EventListCreateAPIView.as_view(), name='event-list-create'),
    path('<int:pk>/delete/', EventDeleteAPIView.as_view(), name='event-delete'),
    path('all/', get_all_events, name='all-events'),
    path('temple/<int:temple_id>/', get_temple_events, name='temple-events'),
    path('book/', book_event, name='book-event'),
]
