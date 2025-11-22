# myapp/services.py

import base64
import cv2
import numpy as np
import pandas as pd
import xgboost as xgb
from ultralytics import YOLO

from .model_loader import yolo_model, xgb_model
from .behavior_logger import log_behavior_to_csv   # 🔥 NEW

# Updated feature list
BEHAVIOR_CLASSES = [
    "rapid_blinking",
    "blank_expression",
    "lip_biting",
    "crossed_arms",
    "touching_face",
    "frowning",
    "frequency"
]


def feedback_for(level):
    return {
        "None": "You're focused! Keep it up.",
        "Mild": "Try to relax and breathe. You're doing fine.",
        "Moderate": "Remember, challenges help you grow. Stay confident!",
        "Severe": "Don't worry—take a moment. You're capable. Let's push forward!",
    }[level]


def predict_behavior(base64_img):

    # decode
    img_bytes = base64.b64decode(base64_img)
    np_img = np.frombuffer(img_bytes, np.uint8)
    frame = cv2.imdecode(np_img, cv2.IMREAD_COLOR)

    # YOLO detect
    results = yolo_model(frame, verbose=False)
    detections = results[0].boxes

    behavior_counts = {
        "rapid_blinking": 0,
        "blank_expression": 0,
        "lip_biting": 0,
        "crossed_arms": 0,
        "touching_face": 0,
        "frowning": 0
    }

    for det in detections:
        conf = float(det.conf.cpu().numpy())
        if conf < 0.40:
            continue
        class_id = int(det.cls.cpu().numpy())
        name = yolo_model.names[class_id]
        if name in behavior_counts:
            behavior_counts[name] += 1

    # compute frequency
    behavior_counts["frequency"] = sum(behavior_counts.values())

    # convert to df
    df_features = pd.DataFrame([behavior_counts], columns=BEHAVIOR_CLASSES)
    dmat = xgb.DMatrix(df_features, feature_names=BEHAVIOR_CLASSES)

    # XGBoost softmax output
    probs = xgb_model.predict(dmat)[0]

    severity_idx = int(np.argmax(probs))
    level = ["None", "Mild", "Moderate", "Severe"][severity_idx]
    prob = float(probs[severity_idx])

    # 🔥 LOG EVENT IN CSV
    log_behavior_to_csv(
        severity=level,
        behavior_counts=behavior_counts,
        probability=prob,
        user_id="anonymous"   # optional; connect to logged-in user later
    )

    return {
        **behavior_counts,
        "probability": prob,
        "severity_code": severity_idx,
        "severity_label": level,
        "feedback": feedback_for(level)
    }
