#!/usr/bin/env bash
# Étape 1/2 : extrait la vidéo 3D de l'appareil en images JPG (1280 px de large).
# Étape 2/2 : les détourer (fond transparent) avec  python scripts/detour-frames.py sequence-camera
#
# Usage : bash scripts/extract-frames.sh chemin/vers/camera.mp4 [nombre_de_frames=150]
# Prérequis : ffmpeg (https://ffmpeg.org).
# Les images vont dans sequence-camera/ (dossier de travail, non versionné) ;
# le site, lui, n'utilise que public/camera/ produit par detour-frames.py.
set -euo pipefail
IN="${1:?Indique la vidéo source}"; N="${2:-150}"
OUT="sequence-camera"; mkdir -p "$OUT"; rm -f "$OUT"/*.jpg
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$IN")
FPS=$(awk -v n="$N" -v d="$DUR" 'BEGIN{printf "%.4f", n/d}')
ffmpeg -hide_banner -i "$IN" -vf "fps=$FPS,scale=1280:-2:flags=lanczos" -q:v 2 -an "$OUT/frame_%03d.jpg"
echo "OK : $(ls "$OUT" | wc -l) images dans $OUT/. Étape suivante : python scripts/detour-frames.py $OUT"
