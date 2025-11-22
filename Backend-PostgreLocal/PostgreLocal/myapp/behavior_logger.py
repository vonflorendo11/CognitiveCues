# myapp/behavior_logger.py
import os
import csv
from datetime import datetime
from django.conf import settings

# CSV path (project root)
CSV_PATH = os.path.join(settings.BASE_DIR, "behavior_logs.csv")

# Ensure header exists
HEADER = [
    "timestamp",
    "user_id",
    "severity_label",
    "probability",
    "rapid_blinking",
    "blank_expression",
    "lip_biting",
    "crossed_arms",
    "touching_face",
    "frowning",
    "frequency"
]

def ensure_csv():
    os.makedirs(os.path.dirname(CSV_PATH), exist_ok=True)
    if not os.path.exists(CSV_PATH):
        with open(CSV_PATH, "w", newline="", encoding="utf-8") as f:
            writer = csv.writer(f)
            writer.writerow(HEADER)

def append_log(entry: dict):
    ensure_csv()
    row = [
        datetime.utcnow().isoformat(),
        entry.get("user_id", "anonymous"),
        entry.get("severity_label", ""),
        entry.get("probability", ""),
        entry.get("rapid_blinking", 0),
        entry.get("blank_expression", 0),
        entry.get("lip_biting", 0),
        entry.get("crossed_arms", 0),
        entry.get("touching_face", 0),
        entry.get("frowning", 0),
        entry.get("frequency", entry.get("rapid_blinking", 0)
                          + entry.get("blank_expression", 0)
                          + entry.get("lip_biting", 0)
                          + entry.get("crossed_arms", 0)
                          + entry.get("touching_face", 0)
                          + entry.get("frowning", 0))
    ]

    with open(CSV_PATH, "a", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(row)

# 🔥 ADD THIS (the missing function)
def log_behavior_to_csv(severity, behavior_counts, probability, user_id="anonymous"):
    """
    Compatibility wrapper so the rest of your system works.
    """
    entry = {
        "user_id": user_id,
        "severity_label": severity,
        "probability": probability,
        **behavior_counts,
    }
    append_log(entry)
