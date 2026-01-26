from rest_framework import serializers
from .models import (
    User,
    Quiz,
    BehaviorLog,
    Notification,
    UserQuizAttempt,
)

# =====================================================
# USER
# =====================================================
class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "full_name",
            "role",
        ]


# =====================================================
# QUIZ
# =====================================================
class QuizSerializer(serializers.ModelSerializer):
    class Meta:
        model = Quiz
        fields = [
            "id",
            "quiz_difficulty",
            "quiz_number",
            "problem_title",
            "problem_description",
            "initial_code",
        ]


# =====================================================
# USER QUIZ ATTEMPT
# =====================================================
class UserQuizAttemptSerializer(serializers.ModelSerializer):
    quiz_title = serializers.CharField(
        source="quiz.problem_title",
        read_only=True
    )

    class Meta:
        model = UserQuizAttempt
        fields = [
            "id",
            "quiz",
            "quiz_title",
            "is_correct",
            "started_at",
            "finished_at",
        ]


# =====================================================
# BEHAVIOR LOG  ✅ THIS FIXES YOUR ERROR
# =====================================================
class BehaviorLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = BehaviorLog
        fields = [
            "id",
            "severity",
            "score",
            "timestamp",
            "source",
            "details",
        ]


# =====================================================
# NOTIFICATIONS
# =====================================================
class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = [
            "id",
            "from_username",
            "type",
            "message",
            "created_at",
            "read",
        ]
