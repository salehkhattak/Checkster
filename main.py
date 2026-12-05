"""Repo-root compatibility entrypoint so `uvicorn main:app` works from `/` or `checkster-v2/backend`."""
from pathlib import Path
import sys

_BACKEND_DIR = Path(__file__).resolve().parent / "checkster-v2" / "backend"
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

from app.main import app  # noqa: E402, F401
