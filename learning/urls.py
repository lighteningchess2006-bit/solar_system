from django.urls import path
from django.contrib.auth import views as auth_views

from . import finance_views, views

app_name = 'learning'

urlpatterns = [
    path('accounts/signup/', views.signup, name='signup'),
    path('accounts/login/', views.StudentLoginView.as_view(), name='login'),
    path('accounts/login/pin/', views.login_pin, name='login_pin'),
    path('accounts/logout/', auth_views.LogoutView.as_view(), name='logout'),
    path('', views.home, name='home'),
    path('science/', views.science, name='science'),
    path('music/', views.music, name='music'),
    path('math/', views.math, name='math'),
    path('basketball/', views.basketball, name='basketball'),
    path('basketball/quiz/', views.basketball_quiz, name='basketball_quiz'),
    path('finance/', finance_views.finance, name='finance'),
    path('finance/remove/<int:pk>/', finance_views.remove_expense, name='finance_remove'),
]
