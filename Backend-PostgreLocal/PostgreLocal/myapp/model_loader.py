# myapp/model_loader.py
"""
SAFE model loader for YOLO + XGBoost

CRITICAL RULES:
- NO torch / ultralytics / xgboost imports at module level
- Models are loaded lazily (on first use)
- Prevents Django from crashing on startup
"""

import os
from django.conf import settings

# -------------------------------------------------
# Model paths
# -------------------------------------------------
YOLO_MODEL_PATH = os.path.join(settings.BASE_DIR, "myapp", "my_model.pt")
XGB_MODEL_PATH = os.path.join(settings.BASE_DIR, "myapp", "xgb_behavior.json")

# -------------------------------------------------
# Internal cached models
# -------------------------------------------------
_yolo_model = None
_xgb_model = None


def get_yolo_model():
    """
    Lazy-load YOLO model.
    This function is only called when behavior detection runs.
    """
    global _yolo_model

    if _yolo_model is not None:
        return _yolo_model

    try:
        from ultralytics import YOLO
    except Exception as e:
        raise RuntimeError(f"Failed to import YOLO / torch: {e}")

    if not os.path.exists(YOLO_MODEL_PATH):
        raise FileNotFoundError(f"YOLO model not found: {YOLO_MODEL_PATH}")

    try:
        _yolo_model = YOLO(YOLO_MODEL_PATH)
    except Exception as e:
        raise RuntimeError(f"Failed to load YOLO model: {e}")

    return _yolo_model


def get_xgb_model():
    """
    Lazy-load XGBoost model.
    """
    global _xgb_model

    if _xgb_model is not None:
        return _xgb_model

    try:
        import xgboost as xgb
    except Exception as e:
        raise RuntimeError(f"Failed to import XGBoost: {e}")

    if not os.path.exists(XGB_MODEL_PATH):
        raise FileNotFoundError(f"XGBoost model not found: {XGB_MODEL_PATH}")

    try:
        booster = xgb.Booster()
        booster.load_model(XGB_MODEL_PATH)
        _xgb_model = booster
    except Exception as e:
        raise RuntimeError(f"Failed to load XGBoost model: {e}")

    return _xgb_model
