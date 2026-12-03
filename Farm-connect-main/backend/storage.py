import os
import logging
from pathlib import Path

logger = logging.getLogger(__name__)

ROOT_DIR = Path(__file__).parent
UPLOADS_DIR = ROOT_DIR / "uploads"
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)

STORAGE_BASE = (os.environ.get("INTEGRATION_PROXY_URL") or "").strip()
EMERGENT_KEY = os.environ.get("EMERGENT_LLM_KEY")
APP_NAME = "agriconnect"
storage_key = None

def init_storage(force: bool = False):
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    return "local-storage"

def put_object(path: str, data: bytes, content_type: str) -> dict:
    target = UPLOADS_DIR / path
    target.parent.mkdir(parents=True, exist_ok=True)
    with open(target, "wb") as f:
        f.write(data)
    meta_path = target.with_suffix(target.suffix + ".meta")
    with open(meta_path, "w", encoding="utf-8") as f:
        f.write(content_type)
    return {"path": path, "size": len(data), "status": "stored"}

def get_object(path: str):
    target = UPLOADS_DIR / path
    if not target.exists():
        raise FileNotFoundError(f"File not found: {path}")
    with open(target, "rb") as f:
        content = f.read()
    meta_path = target.with_suffix(target.suffix + ".meta")
    ctype = "application/octet-stream"
    if meta_path.exists():
        with open(meta_path, "r", encoding="utf-8") as f:
            ctype = f.read().strip()
    return content, ctype
