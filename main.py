"""Vercel entry point for the public NEER demonstration."""

import os

os.environ["NEER_PUBLIC_DEMO"] = "1"

from backend.app.main import app
