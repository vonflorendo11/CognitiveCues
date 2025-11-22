from django.contrib import admin
from django.urls import path
from django.http import HttpResponse

from myapp.views import (
    RegisterView,
    UserDetailView,
    LoginView,
    QuizView,
    CodeExecutionView,
    CodeResultView,
    detect_behavior,
    get_behavior_log,   # <-- REQUIRED IMPORT
)

def home(request):
    return HttpResponse("Hello, world!")

urlpatterns = [
    # Admin panel
    path('admin/', admin.site.urls),

    # Root
    path('', home, name='home'),

    # User endpoints
    path('users/', RegisterView.as_view(), name='user-list'),
    path('users/<str:username>/', UserDetailView.as_view(), name='user-detail'),
    path('login/', LoginView.as_view(), name='login'),

    # Quiz endpoints
    path('quizzes/', QuizView.as_view(), name='quiz-list'),

    # Behavior detection
    path("detect_behavior/", detect_behavior, name="detect_behavior"),

    # Code execution endpoints
    path("execute/", CodeExecutionView.as_view(), name="execute"),
    path("result/<str:token>/", CodeResultView.as_view(), name="result"),

    # Behavior CSV log endpoint
    path("api/behavior-log/", get_behavior_log, name="behavior-log"),
]
