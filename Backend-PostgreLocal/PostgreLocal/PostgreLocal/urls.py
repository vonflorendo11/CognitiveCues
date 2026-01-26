"""
URL configuration for PostgreLocal project.
"""

from django.contrib import admin
from django.urls import path, include

from myapp.views import get_behavior_log  # legacy CSV log endpoint

urlpatterns = [
    # ✅ Admin (ONLY ONCE)
    path("admin/", admin.site.urls),

    # ✅ Main application routes
    path("", include("myapp.urls")),
]
