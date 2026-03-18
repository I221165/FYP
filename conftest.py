# conftest.py — pytest configuration for project-root test runs
# Ensures that `backend/` is on sys.path so that bare imports like
# `from services.X import Y` and `from database import db_manager`
# resolve correctly regardless of where pytest is invoked from.
import sys
import os

# Add the backend directory to the front of sys.path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'backend'))
