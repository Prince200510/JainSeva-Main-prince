from django.urls import path
from .views import (
    CreateOrderView, PaymentCallbackView, PaymentListView, get_user_bookings,
    get_temple_bookings, get_all_bookings, confirm_payment, start_meet, end_meet,
    temple_revenues
)

urlpatterns = [
    path('create-order/', CreateOrderView.as_view(), name='create-order'),
    path('callback/', PaymentCallbackView.as_view(), name='payment-callback'),
    path('list/', PaymentListView.as_view(), name='payment-list'),
    path('', PaymentListView.as_view(), name='payment-list-root'),  # Also allow /api/payments/ directly
    path('user-bookings/', get_user_bookings, name='user-bookings'),
    path('temple-bookings/<int:temple_id>/', get_temple_bookings, name='temple-bookings'),
    path('all-bookings/', get_all_bookings, name='all-bookings'),
    path('confirm/', confirm_payment, name='confirm-payment'),
    path('meet/start/<int:booking_id>/', start_meet, name='start-meet'),
    path('meet/end/<int:booking_id>/', end_meet, name='end-meet'),
    path('temple-revenues/', temple_revenues, name='temple-revenues'),
]
