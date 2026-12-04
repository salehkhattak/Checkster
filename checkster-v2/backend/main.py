"""Compatibility entrypoint so both `uvicorn app.main:app` and `uvicorn main:app` work."""
from app.main import app  # noqa: F401
