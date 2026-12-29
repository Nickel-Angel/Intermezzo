"""Start the local API and the built native app together."""
import argparse
from pathlib import Path
import subprocess
import sys
import threading
import time

import uvicorn

from app.main import app

ROOT = Path(__file__).parent.resolve()


def default_app() -> Path:
    if sys.platform == "darwin":
        return ROOT / "macos/build/Build/Products/Release/Intermezzo.app/Contents/MacOS/Intermezzo"
    return ROOT / "windows/x64/Release/Intermezzo.exe"


def resolve_launch_command(app_path: Path) -> list[str]:
    resolved = app_path.resolve()
    if sys.platform == "darwin":
        bundle = None
        if resolved.suffix == ".app" and resolved.is_dir():
            bundle = resolved
        elif resolved.parent.name == "MacOS" and resolved.parent.parent.name == "Contents" and resolved.parent.parent.parent.suffix == ".app":
            bundle = resolved.parent.parent.parent
        if bundle is not None:
            return ["open", "-W", "-n", str(bundle)]
    return [str(resolved)]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--app", type=Path, default=default_app())
    parser.add_argument("--serve-only", action="store_true")
    options = parser.parse_args()
    app_path = options.app
    if sys.platform == "darwin" and app_path.suffix == ".app" and app_path.is_dir():
        app_path = app_path / "Contents" / "MacOS" / app_path.stem
    if not options.serve_only and not app_path.is_file():
        parser.error(f"Build the native application first: {app_path}")
    # Windowed builds have no console streams for Uvicorn to format.
    logging_options = {"log_config": None, "access_log": False} if sys.stderr is None else {}
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=8766, **logging_options))
    if options.serve_only:
        server.run()
        return
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()
    while not server.started:
        if not thread.is_alive():
            if getattr(sys, "frozen", False):
                import ctypes
                ctypes.windll.user32.MessageBoxW(
                    None, "本地服务启动失败，请检查 Intermezzo 是否已打开或端口 8766 是否被占用。",
                    "Intermezzo", 0x10,
                )
                sys.exit(1)
            sys.exit("Cannot start the API. Check port 8766.")
        time.sleep(0.1)
    try:
        result = subprocess.run(resolve_launch_command(options.app), cwd=ROOT)
        sys.exit(result.returncode)
    finally:
        server.should_exit = True
        thread.join(timeout=10)


if __name__ == "__main__":
    main()
