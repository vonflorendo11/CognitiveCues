import os
from django.conf import settings
from ultralytics import YOLO
import xgboost as xgb

YOLO_MODEL_PATH = os.path.join(settings.BASE_DIR, "myapp", "my_model.pt")
XGB_MODEL_PATH = os.path.join(settings.BASE_DIR, "myapp", "xgb_behavior.json")

yolo_model = YOLO(YOLO_MODEL_PATH)

xgb_model = xgb.Booster()
xgb_model.load_model(XGB_MODEL_PATH)
