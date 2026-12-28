#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
if [ -z "${DEVELOPER_DIR:-}" ] && ! xcodebuild -version >/dev/null 2>&1; then
  if [ -d "/Applications/Xcode.app/Contents/Developer" ]; then
    export DEVELOPER_DIR="/Applications/Xcode.app/Contents/Developer"
  fi
fi
pod install --project-directory=macos
xcodebuild -workspace macos/ChessCoach.xcworkspace -scheme ChessCoach-macOS -configuration Release -derivedDataPath macos/build -destination 'platform=macOS' build
