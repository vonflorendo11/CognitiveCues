from django.urls import path
from . import views
from .views import reset_behavior_log

urlpatterns = [
    # ======================
    # AUTH
    # ======================
    path("register/", views.RegisterView.as_view()),
    path("login/", views.LoginView.as_view()),
    path("me/", views.me_view),

    # ======================
    # QUIZZES
    # ======================
    path("quizzes/", views.QuizView.as_view()),
    path("quiz/submit/", views.submit_quiz),
    path("start-quiz-attempt/", views.start_quiz_attempt),

    # ======================
    # CODE EXECUTION
    # ======================
    path("compile/run/", views.CodeExecutionView.as_view()),
    path("compile/result/<str:token>/", views.CodeResultView.as_view()),

    # ======================
    # BEHAVIOR
    # ======================
    path("behavior/detect/", views.detect_behavior),

    # ✅ Analytics API (CONSISTENT NAMESPACE)
    path("api/behavior-log/", views.get_behavior_log),
    path("api/behavior-log/reset/", reset_behavior_log),

    # ======================
    # INSTRUCTOR
    # ======================
    path("instructor/students/", views.instructor_students),
    path("instructor/add-student/", views.instructor_add_student),
    path("instructor/remove-student/", views.remove_student),
    path("instructor/student-logs/", views.instructor_student_logs),
    path("instructor/student-scores/", views.instructor_student_scores),
    path("instructor/session-behavior/", views.instructor_session_behavior),
    path("instructor/student-attempts/", views.instructor_student_attempts),
    path("instructor/attempt-severity/", views.instructor_attempt_severity_summary),

    # ======================
    # NOTIFICATIONS
    # ======================
    path("notifications/", views.student_notifications),
]
