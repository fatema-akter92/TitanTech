"""Local development settings."""
from .base import *  # noqa: F401,F403
from .base import env

DEBUG = True
ALLOWED_HOSTS = ["localhost", "127.0.0.1", "[::1]"]

# Emails print to the console until an SMTP provider is chosen (PRD §14 Q9).
EMAIL_BACKEND = env(
    "EMAIL_BACKEND", default="django.core.mail.backends.console.EmailBackend"
)

CORS_ALLOWED_ORIGINS = env.list(
    "CORS_ALLOWED_ORIGINS",
    default=["http://localhost:5173", "http://127.0.0.1:5173"],
)

REFRESH_COOKIE_SECURE = False

# ---------------------------------------------------------------------------
# Auth throttling
# ---------------------------------------------------------------------------
# base.py throttles the auth endpoints at 10/min *per IP*, and that is a real
# anti-brute-force control with its own test
# (apps/accounts/tests/test_auth.py::test_repeated_login_attempts_from_one_client_are_rate_limited).
#
# It is also unusable for any automated run from a single machine. App.jsx
# calls POST /auth/refresh/ on every full page load, and that endpoint shares
# the `auth` scope with login -- so a browser-driven suite exhausts the whole
# minute's budget in a few seconds and every signed-in test then fails with a
# 429 that has nothing to do with what it was asserting.
#
# The pytest suite already solves this by monkeypatching the rate per test; a
# real browser cannot, so development relaxes the default instead. Still
# overridable, so the genuine control can be exercised locally:
#
#     AUTH_THROTTLE_RATE=10/min .venv/bin/python manage.py runserver
#
# base.py is untouched, so production keeps 10/min.
REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"] = {  # noqa: F405
    **REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"],  # noqa: F405
    "auth": env("AUTH_THROTTLE_RATE", default="2000/min"),
}
