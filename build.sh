#!/usr/bin/env bash
set -euo pipefail
rm -rf dist
mkdir -p dist/assets/art
cp index.html explore.html grownups.html music-maker.html dist/
cp -R lessons keyboard piano-samples sound-bank string-room dist/
cp -R zoo-src/redesign dist/zoo
cp -R story-games dist/music-stories
cp -R rhythm-static dist/rhythm
cp -R play-along-static dist/play-along
cat src-chunks/app.js.part* > dist/app.js
cat src-chunks/styles.css.part* > dist/styles.css
cat src-chunks/keyboard.js.part* > dist/keyboard.js
cp art-src/*.webp dist/assets/art/
python3 zoo-src/verify.py dist
python3 verify-story-games.py dist
echo "Hen & Bea Music House built in dist/"
