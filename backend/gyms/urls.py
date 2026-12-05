from django.urls import path
from gyms.profile import GymProfileView
from .views import GymRegistrationView

urlpatterns = [
    path("register-gym/", GymRegistrationView.as_view(), name="register-gym"),

]