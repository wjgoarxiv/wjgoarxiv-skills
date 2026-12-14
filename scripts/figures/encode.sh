#!/bin/sh
# Encode the cover frames written by `node cover.mjs frames` into the README assets.
# Needs ffmpeg, img2webp and cwebp. Run from the folder that holds frames/.
set -e
for th in dark light; do
  ffmpeg -y -framerate 30 -i "frames/$th/%04d.png" -c:v libx264 -crf 24 -pix_fmt yuv420p -movflags +faststart "cover-$th.mp4"
  mkdir -p "small/$th"
  for f in frames/$th/*.png; do ffmpeg -y -loglevel error -i "$f" -vf scale=960:540 "small/$th/$(basename "$f")"; done
  img2webp -loop 0 -lossy -q 72 -m 4 -d 33 small/$th/*.png -o "cover-$th.webp"
done
