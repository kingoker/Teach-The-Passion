#!/usr/bin/env bash
# Converts Anastasia's reels into web-ready videos + poster frames in public/video/.
# Usage: npm run media            (reads ../media/instagram by default)
#        MEDIA_DIR=/path npm run media
#        BG_START=4 npm run media (start second of the background clip, default 2)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MEDIA_DIR="${MEDIA_DIR:-$ROOT/../media/instagram}"
OUT="$ROOT/public/video"
BG_START="${BG_START:-2}"
BG_LENGTH="${BG_LENGTH:-9}"

if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "ffmpeg not found. Install it with: brew install ffmpeg" >&2
  exit 1
fi
mkdir -p "$OUT"
echo "Media folder: $MEDIA_DIR"
done_count=0

# Background clip for the final CTA: muted, short, 1280px on the long side.
src="$MEDIA_DIR/studio-dance-warm.mp4"
if [[ -f "$src" ]]; then
  echo "→ bg-studio.mp4 (from second $BG_START, ${BG_LENGTH}s)"
  ffmpeg -loglevel error -y -ss "$BG_START" -i "$src" -t "$BG_LENGTH" -an \
    -vf "scale='if(gt(iw,ih),1280,-2)':'if(gt(iw,ih),-2,1280)'" \
    -c:v libx264 -preset slow -crf 28 -pix_fmt yuv420p -movflags +faststart "$OUT/bg-studio.mp4"
  ffmpeg -loglevel error -y -i "$OUT/bg-studio.mp4" -frames:v 1 -q:v 3 "$OUT/bg-studio.jpg"
  done_count=$((done_count + 1))
else
  echo "· skipped: studio-dance-warm.mp4 not found"
fi

# Reels: 720px wide, sound kept, poster from ~1s in.
for name in review-johanne reel-want-to-teach reel-lesson-1 reel-great-dancer bw-pole-portrait; do
  src="$MEDIA_DIR/$name.mp4"
  if [[ ! -f "$src" ]]; then
    echo "· skipped: $name.mp4 not found"
    continue
  fi
  echo "→ $name.mp4"
  ffmpeg -loglevel error -y -i "$src" -vf "scale=720:-2" \
    -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p \
    -c:a aac -b:a 96k -movflags +faststart "$OUT/$name.mp4"
  ffmpeg -loglevel error -y -ss 1 -i "$OUT/$name.mp4" -frames:v 1 -q:v 3 "$OUT/$name.jpg"
  done_count=$((done_count + 1))
done

echo "Done: $done_count file(s) in public/video/. Restart the dev server or rebuild so the site picks them up."
