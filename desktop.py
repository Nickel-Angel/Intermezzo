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


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--app", type=Path, default=ROOT / "windows/x64/Release/ChessCoach.exe")
    parser.add_argument("--serve-only", action="store_true")
    options = parser.parse_args()
    if not options.serve_only and not options.app.is_file():
        parser.error(f"Build the native application first: {options.app}")
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=8766))
    if options.serve_only:
        server.run()
        return
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()
    while not server.started:
        if not thread.is_alive():
            sys.exit("Cannot start the API. Check port 8766.")
        time.sleep(0.1)
    try:
        result = subprocess.run([str(options.app.resolve())], cwd=ROOT)
        sys.exit(result.returncode)
    finally:
        server.should_exit = True
        thread.join(timeout=10)


if __name__ == "__main__":
    main()
