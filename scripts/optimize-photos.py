"""
Prépare les photos de Grace pour le site : WebP en 800 px et 1600 px de large
(sans jamais agrandir une photo plus petite).

Usage :  python scripts/optimize-photos.py dossier_des_originaux [nom_du_sous_dossier]
Exemple : python scripts/optimize-photos.py "C:/Photos/Mariage Dupont" mariage-dupont

Sortie : public/<sous_dossier>/<photo>-800.webp et -1600.webp
Le script affiche, pour chaque photo, le bloc JSON à coller dans src/data/hero.json
(roue de l'accueil). Pour les albums de la galerie, utiliser plutôt « npm run optimize-images ».
"""
import sys, json, pathlib, re, unicodedata
from PIL import Image, ImageOps

sys.stdout.reconfigure(encoding="utf-8")  # console Windows

if len(sys.argv) < 2:
    sys.exit(__doc__)

ROOT = pathlib.Path(__file__).resolve().parent.parent
src = pathlib.Path(sys.argv[1])
sub = sys.argv[2] if len(sys.argv) > 2 else src.name
slug = lambda s: re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()).strip("-")
sub = slug(sub)
out = ROOT / "public" / sub
out.mkdir(parents=True, exist_ok=True)

blocks = []
for f in sorted(p for p in src.iterdir() if p.suffix.lower() in (".jpg", ".jpeg", ".png", ".tif", ".tiff", ".webp")):
    im = ImageOps.exif_transpose(Image.open(f)).convert("RGB")
    name = slug(f.stem)
    # jamais d'agrandissement : une photo plus petite que 1600 px garde sa largeur d'origine
    big = min(1600, im.width)
    small = min(800, big)
    for w in sorted({small, big}):
        h = round(im.height * w / im.width)
        im.resize((w, h), Image.LANCZOS).save(out / f"{name}-{w}.webp", "WEBP", quality=82, method=6)
    blocks.append({
        "src": f"{sub}/{name}-{big}.webp",
        "srcset": ", ".join(f"{sub}/{name}-{w}.webp {w}w" for w in sorted({small, big})),
        "alt": "DÉCRIS LA PHOTO ICI (texte alternatif)",
        "width": big,
        "height": round(im.height * big / im.width),
    })
    print("✓", f.name)

print("\nÀ coller dans le tableau \"photos\" de l'événement :\n")
print(json.dumps(blocks, ensure_ascii=False, indent=2))
