from django.urls import path
from .views import (
    RequestOTPView, VerifyOTPView,
    create_super_admin, create_sub_admin, create_temple, 
    create_event, get_temple_revenue, get_all_temples_revenue, login, initialize_system,
    get_user_role, list_sub_admins, delete_sub_admin, get_priest_by_phone, get_priest_by_temple
)

urlpatterns = [
    path('request-otp/', RequestOTPView.as_view(), name='request-otp'),
    path('verify-otp/', VerifyOTPView.as_view(), name='verify-otp'),
    path('login/', login, name='login'),
    path('initialize/', initialize_system, name='initialize-system'),
    path('create-super-admin/', create_super_admin, name='create-super-admin'),
    path('create-sub-admin/', create_sub_admin, name='create-sub-admin'),
    path('create-temple/', create_temple, name='create-temple'),
    path('create-event/', create_event, name='create-event'),
    path('temple-revenue/<int:temple_id>/', get_temple_revenue, name='temple-revenue'),
    path('all-temples-revenue/', get_all_temples_revenue, name='all-temples-revenue'),
    
    # New Role Management APIs
    path('get-user-role/', get_user_role, name='get-user-role'),
    path('list-sub-admins/', list_sub_admins, name='list-sub-admins'),
    path('delete-sub-admin/', delete_sub_admin, name='delete-sub-admin'),
    path('priest/', get_priest_by_phone, name='get-priest-by-phone'),
    path('temple-priest/<int:temple_id>/', get_priest_by_temple, name='get-priest-by-temple'),
    path('temple-priest/<int:temple_id>/', get_priest_by_temple, name='get-temple-priest'),
]
