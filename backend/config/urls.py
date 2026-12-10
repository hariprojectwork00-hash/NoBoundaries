from django.urls import path
from pairing import views
urlpatterns = [path("api/sessions", views.create_session), path("api/ice", views.ice)]
