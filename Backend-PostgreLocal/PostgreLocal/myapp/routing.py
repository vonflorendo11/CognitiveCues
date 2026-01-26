# myapp/routing.py
from django.urls import re_path
from .consumers import InstructorConsumer

websocket_urlpatterns = [
    re_path(
        r"ws/instructor/(?P<username>[^/]+)/$",
        InstructorConsumer.as_asgi(),
    ),
]
