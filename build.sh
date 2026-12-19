#!/usr/bin/env bash
set -euo pipefail

rm -rf dist
mkdir -p dist/assets/art

# Copy HTML source.
cp index.html explore.html grownups.html music-maker.html dist/
cp -R lessons keyboard dist/
python3 zoo-src/build.py dist/zoo
python3 zoo-src/verify.py dist
cp -R story-games dist/music-stories
python3 verify-story-games.py dist

# Reconstruct larger static assets from Git-friendly source chunks.
cat src-chunks/app.js.part* > dist/app.js
cat src-chunks/styles.css.part* > dist/styles.css
cat src-chunks/keyboard.js.part* > dist/keyboard.js

# Copy the approved 18 WebP assets from the last verified production snapshot.
# If Netlify expires an immutable snapshot, the still-published site can be
# used as the identical asset source; never publish missing or non-WebP art.
ASSET_BASE="https://6b23f577a0f6d06e2138b094--henandbeas-musichouse.netlify.app/assets/art"
LIVE_ASSET_BASE="https://henandbeas-musichouse.netlify.app/assets/art"
assets=(
  "01_G1_CH01_STORY_P01_8.5-square.webp"
  "02_G1_CH01_STORY_P02_8.5-square.webp"
  "03_G1_CH02_STORY_P01_8.5-square.webp"
  "04_G1_CH02_STORY_P02_8.5-square.webp"
  "05_G1_CH03_STORY_P01_8.5-square.webp"
  "06_G1_CH03_STORY_P02_8.5-square.webp"
  "07_G1_CH04_STORY_P01_8.5-square.webp"
  "08_G1_CH04_STORY_P02_8.5-square.webp"
  "09_G1_CH05_STORY_P01_8.5-square.webp"
  "10_G1_CH05_STORY_P02_8.5-square.webp"
  "11_G1_CH06_STORY_P01_8.5-square.webp"
  "12_G1_CH06_STORY_P02_8.5-square.webp"
  "13_G1_CH07_STORY_P01_8.5-square.webp"
  "14_G1_CH07_STORY_P02_8.5-square.webp"
  "15_G1_CH08_STORY_P01_8.5-square.webp"
  "16_G1_CH08_STORY_P02_8.5-square.webp"
  "17_G1_CH09_STORY_P01_8.5-square.webp"
  "18_G1_CH09_STORY_P02_8.5-square.webp"
)

for asset in "${assets[@]}"; do
  echo "Fetching ${asset}"
  destination="dist/assets/art/${asset}"
  copied=false
  for base in "$ASSET_BASE" "$LIVE_ASSET_BASE"; do
    if curl --fail --silent --show-error --location --connect-timeout 8 --max-time 20 \
      "${base}/${asset}" --output "$destination" &&
      python3 -c 'import sys; b=open(sys.argv[1],"rb").read(12); sys.exit(not (b[:4]==b"RIFF" and b[8:]==b"WEBP"))' "$destination"; then
      copied=true
      break
    fi
    rm -f "$destination"
  done
  if [ "$copied" != true ]; then
    echo "Unable to verify the approved artwork: ${asset}" >&2
    exit 1
  fi
done

echo "Hen & Bea Music House built in dist/"
