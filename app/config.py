from pathlib import Path
import os
import shutil
import sys

# A one-file build unpacks its resources to a temporary directory.
# User files must stay beside the launcher when that directory disappears.
RESOURCE_DIR = Path(__file__).resolve().parent.parent
BASE_DIR = Path(sys.executable).resolve().parent if getattr(sys, "frozen", False) else RESOURCE_DIR
ENGINES_DIR = RESOURCE_DIR / "engines"
WEB_DIR = RESOURCE_DIR / "dist"
LIBRARY_DIR = BASE_DIR / "library"


def find_stockfish_binary() -> Path | None:
    """在 engines 目录下自动查找 Stockfish 可执行文件。"""
    env_path = os.environ.get("STOCKFISH_PATH")
    if env_path and Path(env_path).is_file():
        return Path(env_path)

    if os.name == "nt":
        bundled = sorted(ENGINES_DIR.rglob("stockfish*.exe"))
        if bundled:
            return bundled[0]
    for candidate in (shutil.which("stockfish"), "/opt/homebrew/bin/stockfish", "/usr/local/bin/stockfish"):
        if candidate and Path(candidate).is_file() and os.access(candidate, os.X_OK):
            return Path(candidate)
    return None


OLLAMA_BASE_URL = os.environ.get("OLLAMA_BASE_URL", "http://127.0.0.1:11434")
DEFAULT_OLLAMA_MODEL = os.environ.get("OLLAMA_MODEL", "qwen3.5:4b")

# Stockfish 资源限制（兼顾速度与本机 8 核流畅度）
ENGINE_THREADS = int(os.environ.get("ENGINE_THREADS", "4"))
ENGINE_HASH_MB = int(os.environ.get("ENGINE_HASH_MB", "128"))
DEFAULT_ANALYSIS_TIME = float(os.environ.get("ANALYSIS_TIME", "0.6"))
DEFAULT_MULTIPV = int(os.environ.get("ENGINE_MULTIPV", "3"))
