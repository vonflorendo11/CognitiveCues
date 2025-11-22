import os
import base64
import cv2
import numpy as np
import xgboost as xgb
import csv
from datetime import datetime

from django.conf import settings
from django.http import JsonResponse, HttpResponse
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_exempt

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status

from ultralytics import YOLO

from .models import User, Quiz
from .serializer import UserSerializer, QuizSerializer
from .utils.judge0_client import submit_code, get_submission_result
from .services import predict_behavior


# ----------------------------------------------------
# 🔵 READ CSV SAFELY (FOR ANALYTICS)
# ----------------------------------------------------
@csrf_exempt
def get_behavior_log(request):
    log_path = os.path.join(settings.BASE_DIR, "behavior_logs.csv")

    if not os.path.exists(log_path):
        return JsonResponse({
            "status": "empty",
            "records": []
        })

    records = []
    with open(log_path, newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            records.append(row)

    if len(records) == 0:
        return JsonResponse({
            "status": "empty",
            "records": []
        })

    return JsonResponse({
        "status": "ok",
        "records": records
    })


# ----------------------------------------------------
# Load YOLO + XGBoost ONCE
# ----------------------------------------------------
model_path = os.path.join(settings.BASE_DIR, 'myapp', 'my_model.pt')
yolo_model = YOLO(model_path)

xgb_model = xgb.Booster()
xgb_model.load_model(os.path.join(settings.BASE_DIR, 'myapp', 'xgb_behavior.json'))

BEHAVIOR_CLASSES = [
    "rapid_blinking",
    "blank_expression",
    "lip_biting",
    "crossed_arms",
    "touching_face",
    "frowning",
]


# ----------------------------------------------------
# USER REGISTRATION
# ----------------------------------------------------
@method_decorator(csrf_exempt, name='dispatch')
class RegisterView(APIView):

    def get(self, request):
        users = User.objects.all()
        data = [
            {
                "username": user.username,
                "password_hash": user.password_hash,
                "full_name": user.full_name,
                "role": user.role,
            }
            for user in users
        ]
        return Response(data, status=status.HTTP_200_OK)

    def post(self, request):
        data = dict(request.data)
        for key, value in data.items():
            if isinstance(value, list) and len(value) > 0:
                data[key] = value[0]

        serializer = UserSerializer(data=data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# ----------------------------------------------------
# USER DETAIL
# ----------------------------------------------------
class UserDetailView(APIView):

    def get(self, request, username):
        try:
            user = User.objects.get(username=username)
        except User.DoesNotExist:
            return Response({"detail": "User not found."}, status=status.HTTP_404_NOT_FOUND)

        serializer = UserSerializer(user)
        return Response(serializer.data, status=status.HTTP_200_OK)


# ----------------------------------------------------
# LOGIN
# ----------------------------------------------------
@method_decorator(csrf_exempt, name='dispatch')
class LoginView(APIView):

    def post(self, request):
        data = dict(request.data)
        for key, value in data.items():
            if isinstance(value, list) and len(value) > 0:
                data[key] = value[0]

        username = data.get('username')
        password_hash = data.get('password_hash')

        if not username or not password_hash:
            return Response({"message": "username and password_hash are required"},
                            status=status.HTTP_400_BAD_REQUEST)

        try:
            user = User.objects.get(username=username)
        except User.DoesNotExist:
            return Response({"message": "Invalid credentials"}, status=status.HTTP_400_BAD_REQUEST)

        if user.password_hash != password_hash:
            return Response({"message": "Invalid credentials"}, status=status.HTTP_400_BAD_REQUEST)

        serializer = UserSerializer(user)
        return Response(serializer.data, status=status.HTTP_200_OK)


# ----------------------------------------------------
# QUIZZES
# ----------------------------------------------------
class QuizView(APIView):

    def get(self, request):
        difficulty = request.GET.get('quiz_difficulty')
        number = request.GET.get('quiz_number')

        if difficulty and number:
            try:
                quiz = Quiz.objects.get(quiz_difficulty=difficulty, quiz_number=number)
                serializer = QuizSerializer(quiz)
                return Response(serializer.data, status=status.HTTP_200_OK)
            except Quiz.DoesNotExist:
                return Response({"error": "Quiz not found"}, status=status.HTTP_404_NOT_FOUND)

        quizzes = Quiz.objects.all()
        serializer = QuizSerializer(quizzes, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


# ----------------------------------------------------
# JUDGE0 CODE EXECUTION
# ----------------------------------------------------
class CodeExecutionView(APIView):

    def post(self, request):
        code = request.data.get("source_code")
        language_id = request.data.get("language_id")
        stdin = request.data.get("stdin", "")

        if not code or not language_id:
            return Response({"error": "Both 'source_code' and 'language_id' are required."},
                            status=status.HTTP_400_BAD_REQUEST)

        try:
            token = submit_code(code, language_id, stdin)
            return Response({"token": token}, status=status.HTTP_200_OK)
        except Exception as e:
            print("🔥 Error submitting code:", str(e))
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class CodeResultView(APIView):

    def get(self, request, token):
        try:
            result = get_submission_result(token)
            return Response(result, status=status.HTTP_200_OK)
        except Exception as e:
            print("🔥 Error:", str(e))
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# ----------------------------------------------------
# BEHAVIOR DETECTION (MAIN ENDPOINT)
# ----------------------------------------------------
@csrf_exempt
def detect_behavior(request):

    print("🔵 Received request method:", request.method)
    if request.method != "POST":
        return JsonResponse({"error": "POST only"}, status=400)

    base64_img = request.POST.get("image")
    if not base64_img:
        return JsonResponse({"error": "No image received"}, status=400)

    result = predict_behavior(base64_img)

    return JsonResponse(result)
