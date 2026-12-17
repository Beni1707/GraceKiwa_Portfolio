# Version PowerShell de extract-frames.sh (étape 1/2 : vidéo → images JPG).
# Étape 2/2 : python scripts/detour-frames.py sequence-camera
# Usage : .\scripts\extract-frames.ps1 -Video .\camera.mp4 [-Frames 150]
param([Parameter(Mandatory)][string]$Video, [int]$Frames = 150)
$ErrorActionPreference = 'Stop'
$out = 'sequence-camera'
New-Item -ItemType Directory -Force $out | Out-Null
Remove-Item "$out/*.jpg" -ErrorAction SilentlyContinue
$dur = [double](& ffprobe -v error -show_entries format=duration -of csv=p=0 $Video)
$fps = [math]::Round($Frames / $dur, 4)
& ffmpeg -hide_banner -i $Video -vf "fps=$fps,scale=1280:-2:flags=lanczos" -q:v 2 -an "$out/frame_%03d.jpg"
"OK : $((Get-ChildItem "$out/*.jpg").Count) images dans $out/. Étape suivante : python scripts/detour-frames.py $out"
