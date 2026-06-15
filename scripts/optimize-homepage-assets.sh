#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORKS="$ROOT/works"
ORIGINALS="$WORKS/originals"
MAX_IMAGE_WIDTH=1707
VIDEO_CRF=27
VIDEO_WIDTH=720

HOMEPAGE_IMAGES=(
  langotalk1.png
  langotalk2.png
  mixtiles.png
  mixtiles2.png
  flows1.png
  flows2.png
  ai-chords-helper.png
  emerix.png
  mucho-1.png
  mucho-2.png
)

mkdir -p "$ORIGINALS"

backup_if_needed() {
  local file="$1"
  local source="$WORKS/$file"
  local backup="$ORIGINALS/$file"

  if [[ ! -f "$source" ]]; then
    echo "Missing asset: $source" >&2
    exit 1
  fi

  if [[ ! -f "$backup" ]]; then
    cp "$source" "$backup"
    echo "Backed up $file"
  fi
}

optimize_image() {
  local file="$1"
  local source="$ORIGINALS/$file"
  local target="$WORKS/$file"
  local resized="$WORKS/.tmp-resized-$file"
  local compressed="$WORKS/.tmp-compressed-$file"

  local width
  width="$(sips -g pixelWidth "$source" 2>/dev/null | awk '/pixelWidth/ {print $2}')"

  if [[ -z "$width" ]]; then
    echo "Could not read width for $file" >&2
    exit 1
  fi

  if (( width > MAX_IMAGE_WIDTH )); then
    sips -Z "$MAX_IMAGE_WIDTH" "$source" --out "$resized" >/dev/null
  else
    cp "$source" "$resized"
  fi

  pngquant --quality=70-92 --skip-if-larger --force --output "$compressed" "$resized"
  mv "$compressed" "$target"
  rm -f "$resized"

  echo "Optimized $file"
}

optimize_video() {
  local file="langotalk_video.mp4"
  local source="$ORIGINALS/$file"
  local target="$WORKS/$file"
  local tmp="$WORKS/.tmp-$file"

  backup_if_needed "$file"

  ffmpeg -y -hide_banner -loglevel error -i "$source" \
    -c:v libx264 -crf "$VIDEO_CRF" -preset slow \
    -vf "scale=${VIDEO_WIDTH}:-2:flags=lanczos" \
    -c:a aac -b:a 96k \
    -movflags +faststart \
    "$tmp"

  mv "$tmp" "$target"
  echo "Optimized $file"
}

echo "Backing up homepage assets..."
for image in "${HOMEPAGE_IMAGES[@]}"; do
  backup_if_needed "$image"
done

echo "Optimizing homepage images..."
for image in "${HOMEPAGE_IMAGES[@]}"; do
  optimize_image "$image"
done

echo "Optimizing homepage video..."
optimize_video

human_size() {
  local bytes="$1"
  if command -v numfmt >/dev/null 2>&1; then
    numfmt --to=iec-i --suffix=B "$bytes"
  else
    echo "${bytes}B"
  fi
}

echo
echo "Size comparison:"
for image in "${HOMEPAGE_IMAGES[@]}"; do
  orig_size="$(wc -c < "$ORIGINALS/$image" | tr -d ' ')"
  new_size="$(wc -c < "$WORKS/$image" | tr -d ' ')"
  printf "  %-24s %10s -> %10s\n" "$image" "$(human_size "$orig_size")" "$(human_size "$new_size")"
done

orig_video="$(wc -c < "$ORIGINALS/langotalk_video.mp4" | tr -d ' ')"
new_video="$(wc -c < "$WORKS/langotalk_video.mp4" | tr -d ' ')"
printf "  %-24s %10s -> %10s\n" "langotalk_video.mp4" "$(human_size "$orig_video")" "$(human_size "$new_video")"
