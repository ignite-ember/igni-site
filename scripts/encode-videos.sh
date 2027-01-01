#!/usr/bin/env bash
# Make the site's web encodes of the explainer and developer films.
#
#   scripts/encode-videos.sh [path to igni__business-ops/gtm/videos]
#
# Reads each film's final cut (<slug>/out/<slug>.mp4, 1080x1920, 60 fps,
# ~80 MB) and writes public/videos/<slug>.mp4: 720x1280, 30 fps, H.264
# and AAC, with the index at the front so a browser starts playing before
# the whole file arrives (~9 MB each). The files are gitignored; see
# src/pages/site/Videos.tsx.
set -euo pipefail

src="${1:-../igni__business-ops/gtm/videos}"
out="$(dirname "$0")/../public/videos"
mkdir -p "$out"

for slug in igni-explainer docchain-explainer fleet-explainer docchain-developers fleet-developers atlas-explainer; do
  ffmpeg -nostdin -loglevel error -y -i "$src/$slug/out/$slug.mp4" \
    -vf "scale=720:-2:flags=lanczos,fps=30" \
    -c:v libx264 -preset slow -crf 24 -profile:v high -pix_fmt yuv420p \
    -c:a aac -b:a 128k -movflags +faststart \
    "$out/$slug.mp4"
  echo "$slug: $(du -h "$out/$slug.mp4" | cut -f1)"
done
