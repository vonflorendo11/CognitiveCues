from urllib.parse import urlparse, parse_qsl
import os

DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL not set")

tmp = urlparse(DATABASE_URL)

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": tmp.path.lstrip("/"),
        "USER": tmp.username,
        "PASSWORD": tmp.password,
        "HOST": tmp.hostname,
        "PORT": tmp.port or 5432,
        "OPTIONS": dict(parse_qsl(tmp.query)),  # sslmode=require
        "CONN_MAX_AGE": 60,
    }
}
