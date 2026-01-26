# myapp/services.py
"""
Behavior prediction service (SAFE VERSION)

CRITICAL DESIGN RULE:
- NO torch / ultralytics / cv2 / xgboost imports at module level
- Everything heavy is lazy-loaded inside predict_behavior()

This prevents Django from crashing on startup
(e.g., torch c10.dll failures on Windows).
"""

import base64
from collections import deque


# ===============================
# FEATURE ORDER (MUST MATCH TRAINING)
# ===============================
BEHAVIOR_CLASSES = [
    "rapid_blinking",
    "blank_expression",
    "lip_biting",
    "crossed_arms",
    "touching_face",
    "frowning",
    "frequency",
]

# ===============================
# TEMPORAL SMOOTHING BUFFER
# ===============================
PROB_WINDOW = deque(maxlen=5)  # last 5 frames


def predict_behavior(base64_img):
    """
    Returns:
    {
        severity: none | mild | moderate | severe
        score: float (0–1)
        details: dict
    }
    """

    # -------------------------------------------------
    # LAZY IMPORTS (ABSOLUTELY REQUIRED)
    # -------------------------------------------------
    try:
        import cv2
        import numpy as np
        import pandas as pd
        import xgboost as xgb
    except Exception as e:
        raise RuntimeError(f"ML dependency failed to load: {e}")

    try:
        from .model_loader import get_yolo_model, get_xgb_model
        yolo_model = get_yolo_model()
        xgb_model = get_xgb_model()
        from .behavior_logger import log_behavior_to_csv
    except Exception as e:
        raise RuntimeError(f"Model loader failed: {e}")

    # -------------------------------------------------
    # Decode image
    # -------------------------------------------------
    try:
        img_bytes = base64.b64decode(base64_img)
        np_img = np.frombuffer(img_bytes, np.uint8)
        frame = cv2.imdecode(np_img, cv2.IMREAD_COLOR)

        if frame is None:
            raise ValueError("Decoded frame is None")
    except Exception as e:
        raise RuntimeError(f"Image decoding failed: {e}")

    # -------------------------------------------------
    # YOLO detection
    # -------------------------------------------------
    try:
        results = yolo_model.predict(frame, conf=0.40, verbose=False)
        detections = results[0].boxes
    except Exception as e:
        raise RuntimeError(f"YOLO inference failed: {e}")

    behavior_counts = {
        "rapid_blinking": 0,
        "blank_expression": 0,
        "lip_biting": 0,
        "crossed_arms": 0,
        "touching_face": 0,
        "frowning": 0,
    }

    for det in detections:
        conf = float(det.conf.cpu().numpy())
        if conf < 0.40:
            continue

        class_id = int(det.cls.cpu().numpy())
        name = yolo_model.names[class_id]

        if name in behavior_counts:
            behavior_counts[name] += 1

    # -------------------------------------------------
    # Frequency feature
    # -------------------------------------------------
    behavior_counts["frequency"] = sum(behavior_counts.values())

    # -------------------------------------------------
    # Prepare XGBoost input
    # -------------------------------------------------
    df = pd.DataFrame([behavior_counts], columns=BEHAVIOR_CLASSES)
    dmat = xgb.DMatrix(df, feature_names=BEHAVIOR_CLASSES)

    # -------------------------------------------------
    # Probability prediction
    # -------------------------------------------------
    try:
        probs = xgb_model.predict(dmat, output_margin=False)[0]
    except Exception as e:
        raise RuntimeError(f"XGBoost prediction failed: {e}")

    # -------------------------------------------------
    # TEMPORAL SMOOTHING
    # -------------------------------------------------
    PROB_WINDOW.append(probs)
    smoothed_probs = np.mean(PROB_WINDOW, axis=0)

    max_prob = float(np.max(smoothed_probs))
    severity_idx = int(np.argmax(smoothed_probs))

    # -------------------------------------------------
    # CONFIDENCE MARGIN CHECK
    # -------------------------------------------------
    sorted_probs = np.sort(smoothed_probs)[::-1]
    confidence_margin = float(sorted_probs[0] - sorted_probs[1])

    # -------------------------------------------------
    # FREQUENCY SOFT PENALTY
    # -------------------------------------------------
    freq = behavior_counts["frequency"]
    freq_penalty = min(freq / 6, 1.0)
    adjusted_prob = max_prob * (0.85 + 0.15 * freq_penalty)

    # =================================================
    # REDESIGNED SEVERITY LOGIC (THESIS-CONSISTENT)
    # =================================================

    # -------------------------------------------------
    # BASE SEVERITY FROM MODEL CLASS
    # -------------------------------------------------
    CLASS_TO_SEVERITY = {
        0: "none",
        1: "mild",
        2: "moderate",
        3: "severe",
    }

    base_severity = CLASS_TO_SEVERITY.get(severity_idx, "none")
    severity = base_severity

    # -------------------------------------------------
    # CONFIDENCE GATING (PROBABILITY AS TRUST, NOT DECISION)
    # -------------------------------------------------
    severity_order = ["none", "mild", "moderate", "severe"]

    def downgrade(current, target):
        return severity_order[
            min(severity_order.index(current), severity_order.index(target))
        ]

    if adjusted_prob < 0.30:
        severity = "none"
    elif adjusted_prob < 0.60:
        severity = downgrade(base_severity, "mild")
    elif adjusted_prob < 0.80:
        severity = downgrade(base_severity, "moderate")
    else:
        severity = base_severity

    # -------------------------------------------------
    # DOWNGRADE IF UNCERTAIN (CONSERVATIVE SAFEGUARD)
    # -------------------------------------------------
    if confidence_margin < 0.15:
        if severity == "severe":
            severity = "moderate"
        elif severity == "moderate":
            severity = "mild"

    # -------------------------------------------------
    # FREQUENCY-BASED ESCALATION (SAFE)
    # -------------------------------------------------
    if (
        behavior_counts["frequency"] >= 5
        and severity == "mild"
        and adjusted_prob >= 0.55
    ):
        severity = "moderate"

    # -------------------------------------------------
    # CSV logging
    # -------------------------------------------------
    try:
        log_behavior_to_csv(
            severity=severity,
            behavior_counts=behavior_counts,
            probability=round(adjusted_prob, 3),
            user_id="anonymous",
        )
    except Exception:
        # Logging must NEVER crash inference
        pass

    # -------------------------------------------------
    # FINAL RETURN
    # -------------------------------------------------
    return {
        "severity": severity,
        "score": round(adjusted_prob, 3),
        "details": {
            "base_severity": base_severity,
            "behavior_counts": behavior_counts,
            "raw_probs": probs.tolist(),
            "smoothed_probs": smoothed_probs.tolist(),
            "confidence_margin": round(confidence_margin, 3),
            "predicted_class": severity_idx,
        },
    }
