from django.urls import path
from . import views

urlpatterns = [
    path('', views.TempleListView.as_view(), name='temple-list'),
]
