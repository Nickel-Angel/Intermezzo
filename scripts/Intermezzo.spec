# Windows x64, one file. Keep the RN host's relative paths intact.
from pathlib import Path

from PyInstaller.utils.win32.versioninfo import read_version_info_from_executable

root = Path(SPECPATH).parent
release = root / "windows/x64/Release"
host = release / "Intermezzo.exe"
engine = root / "engines/stockfish/stockfish"

if not (release / "Bundle/index.windows.bundle").is_file():
    raise SystemExit("Build the native Windows app first.")
if not list(engine.glob("stockfish*.exe")):
    raise SystemExit("Missing bundled Stockfish executable.")

# Ship the engine with its source and license. No library, exports or session data.
assets = [
    (str(engine), str(engine.relative_to(root))),
    (str(release / "Bundle"), str((release / "Bundle").relative_to(root))),
]
for name in ("Intermezzo.exe", "Intermezzo.pri", "Microsoft.ReactNative.pri", "*.dll", "*.winmd"):
    assets.append((str(release / name), str(release.relative_to(root))))

analysis = Analysis([str(root / "desktop.py")], pathex=[str(root)], datas=assets)
pyz = PYZ(analysis.pure)
exe = EXE(
    pyz, analysis.scripts, analysis.binaries, analysis.datas, [],
    name="Intermezzo",
    console=False,
    upx=False,
    icon=str(root / "windows/ChessCoach/ChessCoach.ico"),
    version=read_version_info_from_executable(str(host)),
)
