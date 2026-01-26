from django.db import models
from django.utils import timezone

# =====================================================
# CUSTOM USER MODEL (SINGLE SOURCE OF TRUTH)
# =====================================================
class User(models.Model):
    id = models.AutoField(primary_key=True)
    username = models.CharField(max_length=50, unique=True)
    password_hash = models.TextField()
    full_name = models.CharField(max_length=100, blank=True, null=True)
    role = models.CharField(
        max_length=50,
        choices=(("student", "Student"), ("instructor", "Instructor")),
        default="student",
    )

    class Meta:
        db_table = "user"

    def __str__(self):
        return self.username


# =====================================================
# MODULES / LESSONS
# =====================================================
class Module(models.Model):
    id = models.AutoField(primary_key=True)
    title = models.CharField(max_length=100, unique=True)

    class Meta:
        db_table = "module"

    def __str__(self):
        return self.title


class Lesson(models.Model):
    module = models.ForeignKey(Module, on_delete=models.CASCADE, related_name="lessons")
    title = models.CharField(max_length=100, unique=True, primary_key=True)
    pdf_url = models.TextField(blank=True, null=True)

    class Meta:
        db_table = "lesson"

    def __str__(self):
        return f"{self.module.title} - {self.title}"


# =====================================================
# QUIZZES
# =====================================================
class Quiz(models.Model):
    quiz_difficulty = models.CharField(max_length=1)  # A, B, C
    quiz_number = models.IntegerField()
    problem_title = models.CharField(max_length=100, unique=True)
    problem_description = models.TextField(blank=True, null=True)
    initial_code = models.TextField(blank=True, null=True)
    quiz_data = models.JSONField(blank=True, null=True)

    class Meta:
        db_table = "quiz"
        unique_together = ("quiz_difficulty", "quiz_number")

    def __str__(self):
        return f"{self.quiz_difficulty}{self.quiz_number} - {self.problem_title}"


class UserQuizAttempt(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    quiz = models.ForeignKey(Quiz, on_delete=models.CASCADE)

    is_correct = models.BooleanField(default=False)
    started_at = models.DateTimeField(default=timezone.now)
    finished_at = models.DateTimeField(null=True, blank=True)


# =====================================================
# INSTRUCTOR ↔ STUDENT LINK
# =====================================================
class InstructorStudent(models.Model):
    instructor = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="instructor_links",
    )
    student = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="student_links",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "instructor_student"
        unique_together = ("instructor", "student")

    def __str__(self):
        return f"{self.instructor.username} → {self.student.username}"


# =====================================================
# BEHAVIOR LOGGING
# =====================================================
SEVERITY_CHOICES = [
    ("none", "None"),
    ("mild", "Mild"),
    ("moderate", "Moderate"),
    ("severe", "Severe"),
]


class BehaviorLog(models.Model):
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="behavior_logs",
    )
    attempt = models.ForeignKey(
        UserQuizAttempt,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="behavior_logs",
    )
    timestamp = models.DateTimeField(auto_now_add=True)
    severity = models.CharField(
        max_length=10,
        choices=SEVERITY_CHOICES,
        default="none",
    )
    score = models.FloatField(null=True, blank=True)
    source = models.CharField(max_length=50, blank=True)
    details = models.JSONField(null=True, blank=True)

    class Meta:
        db_table = "behavior_log"
        ordering = ["timestamp"]

    def __str__(self):
        return f"{self.user.username} | {self.severity}"


# =====================================================
# NOTIFICATIONS
# =====================================================
FEEDBACK_TYPE_CHOICES = [
    ("motivation", "Motivation"),
    ("hint", "Hint"),
]


class Notification(models.Model):
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    from_username = models.CharField(max_length=150, blank=True, null=True)
    type = models.CharField(max_length=20, choices=FEEDBACK_TYPE_CHOICES)
    message = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    read = models.BooleanField(default=False)

    class Meta:
        db_table = "notification"
        ordering = ["-created_at"]

    def __str__(self):
        return f"Notification → {self.user.username}"
