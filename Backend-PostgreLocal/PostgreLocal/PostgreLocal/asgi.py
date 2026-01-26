import os
from django.core.asgi import get_asgi_application
from channels.routing import ProtocolTypeRouter, URLRouter

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "PostgreLocal.settings")

django_asgi_app = get_asgi_application()

import myapp.routing

application = ProtocolTypeRouter({
    "http": django_asgi_app,
    "websocket": URLRouter(
        myapp.routing.websocket_urlpatterns
    ),
})
