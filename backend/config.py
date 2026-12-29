"""Configuration & secure server-side .env loader for YÊ XINH (Local & Cloud Ready)."""
import os

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.environ.get("YEXINH_DATA_DIR") or os.path.join(BASE_DIR, "data")
UPLOADS_DIR = os.environ.get("YEXINH_UPLOADS_DIR") or os.path.join(DATA_DIR, "uploads") if os.environ.get("YEXINH_DATA_DIR") else os.path.join(BASE_DIR, "uploads")
BACKUPS_DIR = os.environ.get("YEXINH_BACKUPS_DIR") or os.path.join(DATA_DIR, "backups") if os.environ.get("YEXINH_DATA_DIR") else os.path.join(BASE_DIR, "backups")
FRONTEND_DIR = os.path.join(BASE_DIR, "frontend")
BIN_DIR = os.path.join(BASE_DIR, "bin")

DB_PATH = os.environ.get("YEXINH_DB_PATH") or os.path.join(DATA_DIR, "yexinh.db")
BUNDLED_SEED_DB = os.path.join(BASE_DIR, "data", "seed_yexinh.db")
# Persist .env inside DATA_DIR (/data/.env on Railway Volume!) so Admin web-configured API keys survive redeploys
ENV_PATH = os.path.join(DATA_DIR, ".env") if os.environ.get("YEXINH_DATA_DIR") else os.path.join(BASE_DIR, ".env")
LEGACY_ENV_PATH = os.path.join(BASE_DIR, ".env")
PDF_EXTRACT_BIN = os.path.join(BIN_DIR, "pdf_extract")

WORKSPACE_VI_SINH = "/Users/phamminhdan/Downloads/Y1/Vi Sinh"
WORKSPACE_8_VISINH = "/Users/phamminhdan/Downloads/Y1/8. VI SINH"

MAX_UPLOAD_BYTES = 15 * 1024 * 1024  # 15 MB hard cap
ALLOWED_UPLOAD_EXTS = {
    "pdf", "docx", "pptx", "txt", "md", "csv",
    "png", "jpg", "jpeg", "webp", "gif",
}

for d in (DATA_DIR, UPLOADS_DIR, BACKUPS_DIR):
    os.makedirs(d, exist_ok=True)


def load_env_file():
    """Load key=value pairs from persistent .env (and legacy fallback) without overriding process env."""
    env_map = {}
    paths = [LEGACY_ENV_PATH, ENV_PATH] if LEGACY_ENV_PATH != ENV_PATH else [ENV_PATH]
    for p in paths:
        if os.path.exists(p):
            with open(p, "r", encoding="utf-8") as f:
                for line in f:
                    s = line.strip()
                    if not s or s.startswith("#") or "=" not in s:
                        continue
                    k, v = s.split("=", 1)
                    k = k.strip()
                    v = v.strip().strip('"').strip("'")
                    env_map[k] = v
    return env_map


def get_secret(name: str, default: str = "") -> str:
    val = os.environ.get(name)
    if val:
        return val
    return load_env_file().get(name, default)


def save_env_secret(key: str, value: str):
    """Persist API key/config safely in server-side .env (chmod 600)."""
    env_map = load_env_file()
    if value is None or value == "":
        env_map.pop(key, None)
    else:
        env_map[key] = value
    lines = ["# YÊ XINH Server Configuration (NEVER commit or expose to browser)"]
    for k, v in sorted(env_map.items()):
        lines.append(f"{k}={v}")
    with open(ENV_PATH, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    try:
        os.chmod(ENV_PATH, 0o600)
    except OSError:
        pass
