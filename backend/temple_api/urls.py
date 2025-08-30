from django.contrib import admin
from django.urls import path, include
from payments.views import start_meet
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/auth/', include('authapp.urls')),
    path('api/events/', include('events.urls')),
    path('api/payments/', include('payments.urls')),
    path('api/temples/', include('temples.urls')),
    path('api/bookings/', include('bookings.urls')),
    # Backwards-compatible meet start endpoint used by frontend
    path('api/meet/start/<int:booking_id>/', start_meet),
]

# Serve media files in development
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
