#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
pod install --project-directory=macos
xcodebuild -workspace macos/ChessCoach.xcworkspace -scheme ChessCoach-macOS -configuration Release -derivedDataPath macos/build -destination 'platform=macOS' build
