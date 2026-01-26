import os
import json
import csv
from datetime import datetime

from django.conf import settings
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from django.contrib.auth.hashers import make_password
from django.utils import timezone
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from .models import InstructorStudent
from django.contrib.auth.hashers import check_password
from .models import User
from .serializer import UserSerializer
import numpy as np

def to_python(obj):
    """
    Recursively convert numpy types to native Python types
    so they can be JSON serialized and stored safely.
    """
    if isinstance(obj, dict):
        return {k: to_python(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [to_python(v) for v in obj]
    if isinstance(obj, np.generic):  # np.float32, np.int64, etc.
        return obj.item()
    return obj
# ===============================
# SAFE ML IMPORTS
# ===============================
try:
    import xgboost as xgb
except Exception:
    xgb = None

try:
    from ultralytics import YOLO
except Exception:
    YOLO = None

# ===============================
# MODELS & SERIALIZERS
# ===============================
from .models import (
    User,
    Quiz,
    BehaviorLog,
    InstructorStudent,
    Notification,
    UserQuizAttempt,
)

from .serializer import (
    UserSerializer,
    QuizSerializer,
    BehaviorLogSerializer,
    NotificationSerializer,
)

from .utils.judge0_client import submit_code, get_submission_result
from .services import predict_behavior


# ======================================================
# LEGACY CSV BEHAVIOR LOG (DO NOT REMOVE)
# ======================================================
@csrf_exempt
def get_behavior_log(request):
    path = os.path.join(settings.BASE_DIR, "behavior_logs.csv")
    if not os.path.exists(path):
        return JsonResponse({"records": []}, status=200)

    with open(path, newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))

    return JsonResponse({"records": rows}, status=200)

@csrf_exempt
def reset_behavior_log(request):
    if request.method != "POST":
        return JsonResponse({"error": "Invalid request"}, status=405)

    path = os.path.join(settings.BASE_DIR, "behavior_logs.csv")

    if not os.path.exists(path):
        return JsonResponse({"status": "already_empty"}, status=200)

    with open(path, newline="", encoding="utf-8") as f:
        reader = csv.reader(f)
        headers = next(reader, None)

    with open(path, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        if headers:
            writer.writerow(headers)

    return JsonResponse({"status": "reset_success"}, status=200)

# ======================================================
# HELPER (SAFE — NO request.body)
# ======================================================
def get_request_user(request):
    """
    Safe user resolver.
    Works with:
    - Headers (X-User)
    - Query params (?username=)
    - FormData (request.POST)
    """
    username = (
        request.headers.get("X-User")
        or request.GET.get("username")
        or request.POST.get("username")
    )

    if not username:
        return None

    return User.objects.filter(username=username).first()


# ======================================================
# AUTH
# ======================================================
@method_decorator(csrf_exempt, name="dispatch")
class RegisterView(APIView):
    def post(self, request):
        data = request.data

        username = data.get("username")
        password = data.get("password")
        full_name = data.get("full_name", "")
        role = data.get("role", "student")

        if not username or not password:
            return Response({"detail": "Username and password required"}, status=400)

        if role not in ("student", "instructor"):
            return Response({"detail": "Invalid role"}, status=400)

        if User.objects.filter(username=username).exists():
            return Response({"detail": "Username exists"}, status=400)

        user = User.objects.create(
            username=username,
            password_hash=make_password(password),
            full_name=full_name,
            role=role,
        )

        return Response(
            {"username": user.username, "role": user.role},
            status=201
        )



@method_decorator(csrf_exempt, name="dispatch")
class LoginView(APIView):
    def post(self, request):
        username = request.data.get("username")
        password = request.data.get("password_hash")  # plain password

        if not username or not password:
            return Response({"detail": "Username and password required"}, status=400)

        try:
            user = User.objects.get(username=username)
        except User.DoesNotExist:
            return Response({"detail": "Invalid credentials"}, status=400)

        # ✅ CORRECT password verification
        if not check_password(password, user.password_hash):
            return Response({"detail": "Invalid credentials"}, status=400)

        data = UserSerializer(user).data
        data["is_instructor"] = user.role == "instructor"
        return Response(data, status=200)


@csrf_exempt
def me_view(request):
    user = get_request_user(request)
    if not user:
        return JsonResponse({"detail": "Not authenticated"}, status=401)

    return JsonResponse({
        "username": user.username,
        "full_name": user.full_name,
        "role": user.role,
        "is_instructor": user.role == "instructor",
    })


# ======================================================
# QUIZ FETCH
# ======================================================
@method_decorator(csrf_exempt, name="dispatch")
class QuizView(APIView):
    def get(self, request):
        quiz_difficulty = request.GET.get("quiz_difficulty")
        quiz_number = request.GET.get("quiz_number")

        if not quiz_difficulty or not quiz_number:
            return Response(
                {"error": "quiz_difficulty and quiz_number are required"},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            quiz = Quiz.objects.get(
                quiz_difficulty=quiz_difficulty,
                quiz_number=int(quiz_number)
            )
        except Quiz.DoesNotExist:
            return Response(
                {"error": "Quiz not found"},
                status=status.HTTP_404_NOT_FOUND
            )

        return Response({
            "quizId": quiz.id,
            "difficulty": quiz.quiz_difficulty,
            "number": quiz.quiz_number,
            "title": quiz.problem_title,
            "question": quiz.problem_description,
            "initialCode": quiz.initial_code or "",
        }, status=status.HTTP_200_OK)


# ======================================================
# JUDGE0
# ======================================================
class CodeExecutionView(APIView):
    def post(self, request):
        token = submit_code(
            request.data["source_code"],
            request.data["language_id"],
            request.data.get("stdin", ""),
        )
        return Response({"token": token})


class CodeResultView(APIView):
    def get(self, request, token):
        return Response(get_submission_result(token))


# ======================================================
# QUIZ SUBMISSION (JSON)
# ======================================================
@csrf_exempt
def submit_quiz(request):
    if request.method != "POST":
        return JsonResponse({"error": "POST required"}, status=405)

    # -------------------------------------------------
    # Resolve authenticated user
    # -------------------------------------------------
    user = get_request_user(request)
    if not user:
        return JsonResponse({"error": "Not authenticated"}, status=401)

    # -------------------------------------------------
    # Parse JSON body
    # -------------------------------------------------
    try:
        data = json.loads(request.body.decode("utf-8"))
    except Exception:
        return JsonResponse({"error": "Invalid JSON"}, status=400)

    quiz_id = data.get("quiz_id")
    attempt_id = data.get("attempt_id")
    is_correct = bool(data.get("is_correct"))

    # -------------------------------------------------
    # Guards
    # -------------------------------------------------
    if not str(quiz_id).isdigit():
        return JsonResponse(
            {"error": f"Invalid quiz_id: {quiz_id}"},
            status=400
        )

    if not str(attempt_id).isdigit():
        return JsonResponse(
            {"error": f"Invalid attempt_id: {attempt_id}"},
            status=400
        )

    # -------------------------------------------------
    # Fetch quiz
    # -------------------------------------------------
    try:
        quiz = Quiz.objects.get(id=int(quiz_id))
    except Quiz.DoesNotExist:
        return JsonResponse({"error": "Quiz not found"}, status=404)

    # -------------------------------------------------
    # Fetch ACTIVE attempt (do NOT filter by quiz)
    # -------------------------------------------------
    try:
        attempt = UserQuizAttempt.objects.get(
            id=int(attempt_id),
            user=user,
            finished_at__isnull=True
        )
    except UserQuizAttempt.DoesNotExist:
        return JsonResponse(
            {"error": "Invalid or finished attempt"},
            status=400
        )

    # -------------------------------------------------
    # Finalize attempt
    # -------------------------------------------------
    attempt.quiz = quiz
    attempt.is_correct = is_correct
    attempt.finished_at = timezone.now()
    attempt.save()

    return JsonResponse(
        {
            "success": True,
            "attempt_id": attempt.id,
        },
        status=200
    )




@csrf_exempt
def detect_behavior(request):
    if request.method != "POST":
        return JsonResponse({"error": "POST required"}, status=405)

    # -------------------------------------------------
    # Resolve user
    # -------------------------------------------------
    user = get_request_user(request)
    if not user:
        return JsonResponse({"error": "Not authenticated"}, status=401)

    # -------------------------------------------------
    # Parse JSON body
    # -------------------------------------------------
    try:
        print("RAW BODY:", request.body)  # 🔍 DEBUG
        data = json.loads(request.body.decode("utf-8"))
        print("PARSED:", data, type(data))  # 🔍 DEBUG
    except Exception as e:
        print("❌ JSON parse error:", e)
        return JsonResponse({"error": "Invalid JSON"}, status=400)

    # -------------------------------------------------
    # 🔒 DEFENSIVE GUARD (THIS FIXES YOUR CRASH)
    # -------------------------------------------------
    if not isinstance(data, dict):
        return JsonResponse(
            {"error": "Invalid payload format (expected JSON object)"},
            status=400,
        )

    # -------------------------------------------------
    # Read base64 image
    # -------------------------------------------------
    base64_img = data.get("image_base64")
    if not base64_img:
        return JsonResponse({"error": "Missing image"}, status=400)

    # -------------------------------------------------
    # Read attempt_id (optional)
    # -------------------------------------------------
    attempt_id = data.get("attempt_id")
    attempt = None

    if attempt_id is not None:
        # 🔒 HARD GUARD
        if not str(attempt_id).isdigit():
            print("⚠️ Invalid attempt_id received:", attempt_id)
            attempt = None
        else:
            attempt = UserQuizAttempt.objects.filter(
                id=int(attempt_id),
                user=user,
                finished_at__isnull=True
            ).first()


    # -------------------------------------------------
    # Run ML
    # -------------------------------------------------
    try:
        raw_result = predict_behavior(base64_img)
    except Exception:
        import traceback
        print("🔥 predict_behavior FAILED")
        traceback.print_exc()
        return JsonResponse({"error": "ML inference failed"}, status=500)

    result = to_python(raw_result)

    # -------------------------------------------------
    # Normalize
    # -------------------------------------------------
    severity = (result.get("severity") or "none").lower()
    score = float(result.get("score", 0))

    # -------------------------------------------------
    # Save log
    # -------------------------------------------------
    log = BehaviorLog.objects.create(
        user=user,
        attempt=attempt,
        severity=severity,
        score=score,
        source="ml",
        details=result,
    )

    # -------------------------------------------------
    # Notify instructor
    # -------------------------------------------------
    if attempt:
        channel_layer = get_channel_layer()
        if channel_layer:
            for link in InstructorStudent.objects.filter(student=user):
                try:
                    async_to_sync(channel_layer.group_send)(
                        f"instructor_{link.instructor.username}",
                        {
                            "type": "behavior_update",
                            "payload": {
                                "student_username": user.username,
                                "attempt_id": attempt.id,
                                "severity": severity,
                                "timestamp": log.timestamp.isoformat(),
                            },
                        },
                    )
                except Exception as e:
                    print("⚠️ WebSocket notify failed:", e)

    return JsonResponse(
        {
            "severity": severity,
            "score": score,
            "timestamp": log.timestamp.isoformat(),
        },
        status=200
    )



# ======================================================
# INSTRUCTOR
# ======================================================
@csrf_exempt
def instructor_students(request):
    # Debug (you can remove later)
    print("HEADERS:", dict(request.headers))
    print("GET:", request.GET)

    instr = get_request_user(request)
    print("Resolved instructor:", instr)

    if not instr or instr.role != "instructor":
        return JsonResponse({"detail": "Forbidden"}, status=403)

    students = []

    links = InstructorStudent.objects.filter(instructor=instr)

    for link in links:
        latest = (
            BehaviorLog.objects
            .filter(user=link.student)
            .order_by("-timestamp")
            .first()
        )

        students.append({
            "username": link.student.username,
            "full_name": link.student.full_name,
            "latest_behavior": {
                "severity": latest.severity if latest else "none",
                "timestamp": latest.timestamp.isoformat() if latest else None,
            },
        })

    return JsonResponse(
        {"students": students},
        status=200
    )


@csrf_exempt
def instructor_add_student(request):
    instr = get_request_user(request)

    if not instr or instr.role != "instructor":
        return JsonResponse({"detail": "Forbidden"}, status=403)

    data = json.loads(request.body.decode())
    student = User.objects.get(username=data["student_username"])

    InstructorStudent.objects.get_or_create(
        instructor=instr,
        student=student,
    )

    return JsonResponse({"detail": "linked"})


@csrf_exempt
def remove_student(request):
    if request.method != "POST":
        return JsonResponse({"error": "POST required"}, status=405)

    try:
        body = json.loads(request.body)
        student_username = body.get("student_username")
        instructor_username = request.headers.get("X-User")

        if not student_username or not instructor_username:
            return JsonResponse({"error": "Missing data"}, status=400)

        InstructorStudent.objects.filter(
            instructor__username=instructor_username,
            student__username=student_username
        ).delete()

        return JsonResponse({"success": True})

    except Exception as e:
        return JsonResponse({"error": str(e)}, status=500)



@csrf_exempt
def instructor_student_logs(request):
    student = User.objects.get(username=request.GET["student_username"])
    logs = BehaviorLog.objects.filter(user=student).order_by("-timestamp")[:50]

    return JsonResponse({
        "logs": BehaviorLogSerializer(logs, many=True).data
    })


@csrf_exempt
def instructor_student_scores(request):
    instr = get_request_user(request)
    results = []

    for link in InstructorStudent.objects.filter(instructor=instr):
        attempts = UserQuizAttempt.objects.filter(user=link.student)
        total = attempts.count()
        correct = attempts.filter(is_correct=True).count()

        results.append({
            "username": link.student.username,
            "score": f"{correct}/{total}" if total else "0/0",
        })

    return JsonResponse({"scores": results})

@csrf_exempt
def instructor_student_attempts(request):
    instr = get_request_user(request)
    if not instr or instr.role != "instructor":
        return JsonResponse({"detail": "Forbidden"}, status=403)

    student_username = request.GET.get("student_username")
    if not student_username:
        return JsonResponse({"error": "student_username required"}, status=400)

    try:
        student = User.objects.get(username=student_username)
    except User.DoesNotExist:
        return JsonResponse({"error": "Student not found"}, status=404)

    attempts = (
        UserQuizAttempt.objects
        .filter(user=student, finished_at__isnull=False)
        .select_related("quiz")
        .order_by("-finished_at")
    )

    data = []
    for a in attempts:
        data.append({
            "id": a.id,
            "quiz": f"{a.quiz.quiz_difficulty}{a.quiz.quiz_number} - {a.quiz.problem_title}",
            "started_at": a.started_at.isoformat() if a.started_at else None,
            "finished_at": a.finished_at.isoformat() if a.finished_at else None,
        })

    return JsonResponse({"attempts": data}, status=200)




# ======================================================
# NOTIFICATIONS
# ======================================================
@csrf_exempt
def student_notifications(request):
    user = get_request_user(request)
    notifs = Notification.objects.filter(user=user).order_by("-created_at")

    return JsonResponse({
        "notifications": NotificationSerializer(notifs, many=True).data
    })

@csrf_exempt
def instructor_session_behavior(request):
    instr = get_request_user(request)
    if not instr or instr.role != "instructor":
        return JsonResponse({"detail": "Forbidden"}, status=403)

    student = User.objects.get(username=request.GET["student_username"])
    attempt = UserQuizAttempt.objects.get(id=request.GET["attempt_id"])

    if attempt.user != student:
        return JsonResponse({"detail": "Invalid attempt"}, status=400)

    logs = BehaviorLog.objects.filter(
        attempt=attempt
    ).order_by("timestamp")

    return JsonResponse({
        "attempt": {
            "quiz": attempt.quiz.problem_title,
            "started_at": attempt.started_at,
            "finished_at": attempt.finished_at,
        },
        "behaviors": BehaviorLogSerializer(logs, many=True).data,
    })



@csrf_exempt
def start_quiz_attempt(request):
    if request.method != "POST":
        return JsonResponse({"detail": "POST required"}, status=405)

    try:
        user = get_request_user(request)
        if not user:
            return JsonResponse({"error": "Not authenticated"}, status=401)

        data = json.loads(request.body.decode())
        quiz_id = data.get("quiz_id")

        if not quiz_id or not str(quiz_id).isdigit():
            return JsonResponse({"error": "Invalid quiz_id"}, status=400)

        # ✅ SINGLE SOURCE OF TRUTH
        quiz = Quiz.objects.get(id=int(quiz_id))

        # ✅ Close unfinished attempts for this quiz
        UserQuizAttempt.objects.filter(
            user=user,
            quiz=quiz,
            finished_at__isnull=True
        ).update(finished_at=timezone.now())

        # ✅ Create new attempt
        attempt = UserQuizAttempt.objects.create(
            user=user,
            quiz=quiz,
            started_at=timezone.now(),
        )

        return JsonResponse({"attempt_id": attempt.id}, status=201)

    except Quiz.DoesNotExist:
        return JsonResponse({"error": "Quiz not found"}, status=404)

    except Exception as e:
        print("❌ start_quiz_attempt error:", e)
        return JsonResponse({"error": str(e)}, status=500)


@csrf_exempt
def instructor_attempt_severity_summary(request):
    instr = get_request_user(request)
    if not instr or instr.role != "instructor":
        return JsonResponse({"detail": "Forbidden"}, status=403)

    attempt_id = request.GET.get("attempt_id")
    if not attempt_id:
        return JsonResponse({"error": "attempt_id required"}, status=400)

    # Optional but RECOMMENDED: ensure attempt belongs to instructor’s student
    logs = BehaviorLog.objects.filter(
        attempt_id=attempt_id
    )

    if not logs.exists():
        return JsonResponse({
            "overall_severity": "none",
            "average_score": 0.0,
            "samples": 0
        })

    severity_map = {
        "none": 0,
        "mild": 1,
        "moderate": 2,
        "severe": 3,
    }

    scores = [
        severity_map.get((log.severity or "none").lower(), 0)
        for log in logs
    ]

    avg = sum(scores) / len(scores)

    if avg < 0.5:
        overall = "none"
    elif avg < 1.5:
        overall = "mild"
    elif avg < 2.5:
        overall = "moderate"
    else:
        overall = "severe"

    return JsonResponse({
        "overall_severity": overall,
        "average_score": round(avg, 2),
        "samples": len(scores),
    })

@csrf_exempt
def attempt_severity(request):
    attempt_id = request.GET.get("attempt_id")
    if not attempt_id:
        return JsonResponse({"error": "Missing attempt_id"}, status=400)

    logs = BehaviorLog.objects.filter(attempt_id=attempt_id)

    if not logs.exists():
        return JsonResponse({
            "overall_severity": "none",
            "average_score": 0,
            "samples": 0
        })

    severity_map = {
        "none": 0,
        "mild": 1,
        "moderate": 2,
        "severe": 3,
    }

    scores = [
        severity_map.get((log.severity or "none").lower(), 0)
        for log in logs
    ]

    avg = sum(scores) / len(scores)

    if avg < 0.5:
        overall = "none"
    elif avg < 1.5:
        overall = "mild"
    elif avg < 2.5:
        overall = "moderate"
    else:
        overall = "severe"

    return JsonResponse({
        "overall_severity": overall,
        "average_score": round(avg, 2),
        "samples": len(scores)
    })


