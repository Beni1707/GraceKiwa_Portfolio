"""
Détoure la séquence de l'appareil photo (fond transparent) pour que le nom
puisse passer DERRIÈRE l'appareil sur l'accueil.

Usage :
    pip install "rembg[cpu]" pillow
    python scripts/detour-frames.py [dossier_des_frames_jpg] [modèle]

Par défaut : sequence-camera/ (images extraites par extract-frames.sh/.ps1) et le modèle u2net
(téléchargé automatiquement au premier lancement, ~170 Mo).

Sortie (WebP avec canal alpha) :
    public/camera/desktop/frame_NNN.webp   1280 px de large, toutes les frames
    public/camera/mobile/frame_NNN.webp     800 px de large, une frame sur deux
    src/data/frames-manifest.json                nombre de frames de chaque série

Les sources font 1280 × 720 : une série à 1600 px demanderait d'agrandir les images,
ce qui n'apporterait aucun détail ; elle n'est donc pas produite.
"""
import sys, json, pathlib, time
from PIL import Image
from rembg import remove, new_session

ROOT = pathlib.Path(__file__).resolve().parent.parent
src = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "sequence-camera"
model = sys.argv[2] if len(sys.argv) > 2 else "u2net"
frames = sorted(src.glob("*.jpg"))
if not frames:
    sys.exit(f"Aucune frame JPG dans {src}")

out_d = ROOT / "public" / "camera" / "desktop"
out_m = ROOT / "public" / "camera" / "mobile"
for d in (out_d, out_m):
    d.mkdir(parents=True, exist_ok=True)
    for old in d.glob("frame_*.webp"):
        old.unlink()

session = new_session(model)
mobile = 0
t0 = time.time()
for i, f in enumerate(frames):
    cut = remove(Image.open(f).convert("RGB"), session=session, post_process_mask=True)
    # on efface les pixels presque transparents (poussière du masque)
    a = cut.getchannel("A").point(lambda v: 0 if v < 10 else v)
    cut.putalpha(a)
    cut.save(out_d / f"frame_{i + 1:03d}.webp", "WEBP", quality=82, method=6, exact=False)
    if i % 2 == 0:
        mobile += 1
        h = round(cut.height * 800 / cut.width)
        cut.resize((800, h), Image.LANCZOS).save(out_m / f"frame_{mobile:03d}.webp", "WEBP", quality=80, method=6)
    print(f"{i + 1}/{len(frames)}  {time.time() - t0:.0f} s", flush=True)

(ROOT / "src" / "data" / "frames-manifest.json").write_text(
    json.dumps({"desktop": len(frames), "mobile": mobile, "alpha": True, "mobileWidth": 800}) + "\n", encoding="utf-8")
print("Terminé :", len(frames), "frames ordinateur,", mobile, "frames mobile")
