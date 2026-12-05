"""Repo-root compatibility package forwarding `app.*` to `checkster-v2/backend/app`."""
from pathlib import Path
import sys

_BACKEND_DIR = Path(__file__).resolve().parents[1] / "checkster-v2" / "backend"
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

__path__ = [str(_BACKEND_DIR / "app")]
