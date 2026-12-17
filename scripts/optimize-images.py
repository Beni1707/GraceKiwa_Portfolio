"""
Photos des albums : originaux → WebP en 3 tailles + mise à jour de src/data/albums.json.

Usage :  npm run optimize-images      (= python scripts/optimize-images.py)
Prérequis : Python 3 et Pillow (pip install pillow ; pour les .heic : pip install pillow-heif)

1. Déposer les originaux dans photos/originales/<dossier>/ (dossier indiqué par chaque
   album dans src/data/albums.json : mariage, collation, autres).
2. Lancer la commande. Pour chaque photo retenue par la « selection » de l'album :
   public/albums/<album>/<nom>-480.webp, -1200.webp et -2400.webp
   - orientation EXIF appliquée (une photo prise en portrait reste en portrait) ;
   - AUCUNE métadonnée conservée (ni EXIF, ni GPS, ni date, ni modèle d'appareil, ni XMP) ;
   - jamais d'agrandissement ; les fichiers déjà à jour ne sont pas régénérés ;
   - un aperçu flou de 20 px et la couleur dominante, affichés pendant le chargement.
3. La liste « photos » de l'album est réécrite ; les textes alternatifs et points focaux
   viennent de « details » (à compléter pour toute nouvelle photo), avec altEn / legendeEn
   pour la version anglaise.

Correspondance des noms insensible à la casse, aux espaces et à l'extension :
« mariage15 » trouve « Mariage15.jpeg », « mariage 15.JPG » ou « mariage15.heic ».
Un nom introuvable n'est jamais remplacé par une autre photo : il est signalé.
"""
import sys, json, pathlib, re, base64, io
from PIL import Image, ImageOps

sys.stdout.reconfigure(encoding="utf-8")  # console Windows
try:
    from pillow_heif import register_heif_opener  # facultatif : photos .heic d'iPhone
    register_heif_opener()
except ImportError:
    pass

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "src" / "data" / "albums.json"
SRC = ROOT / "photos" / "originales"
OUT = ROOT / "public" / "albums"
SIZES = (480, 1200, 2400)
EXT = {".jpg", ".jpeg", ".png", ".heic", ".heif", ".tif", ".tiff", ".webp"}


def key(path):
    """« Mariage 15.jpg.jpeg » → « mariage15 » (casse, espaces et extensions ignorés)."""
    name = path.name
    while pathlib.Path(name).suffix.lower() in EXT:
        name = name[: -len(pathlib.Path(name).suffix)]
    return re.sub(r"\s+", "", name).lower()


def natural(k):
    """Ordre numérique : collation < collation3 < collation10 (sans numéro = 1)."""
    m = re.search(r"(\d+)$", k)
    return (re.sub(r"\d+$", "", k), int(m.group(1)) if m else 1)


def clean_copy(im):
    """Nouvelle image construite à partir des seuls pixels : aucune métadonnée ne survit."""
    im = ImageOps.exif_transpose(im).convert("RGB")
    out = Image.new("RGB", im.size)
    out.paste(im)
    return out


data = json.loads(DATA.read_text(encoding="utf-8"))
report = {"introuvables": [], "non_utilisees": {}, "regenerees": 0, "a_jour": 0}

for album in data["albums"]:
    aid = album["id"]
    folder = SRC / album.get("dossier", aid)
    files = {key(f): f for f in sorted(folder.glob("*")) if f.is_file() and f.suffix.lower() in EXT} if folder.exists() else {}
    # ordre d'affichage
    order, seen = [], set()
    for want in album.get("selection", ["*"]):
        if want == "*":
            for k in sorted((k for k in files if k not in seen), key=natural):
                order.append(k); seen.add(k)
            continue
        w = re.sub(r"\s+", "", want).lower()
        if w in files and w not in seen:
            order.append(w); seen.add(w)
        elif w not in files:
            report["introuvables"].append(f"{aid} : « {want} » (dossier photos/originales/{folder.name}/)")
    unused = sorted((files[k].name for k in files if k not in seen), key=lambda n: natural(key(pathlib.Path(n))))
    if unused:
        report["non_utilisees"][aid] = unused

    out_dir = OUT / aid
    out_dir.mkdir(parents=True, exist_ok=True)
    details = album.get("details", {})
    photos, keep = [], set()
    for k in order:
        src = files[k]
        slug = re.sub(r"[^a-z0-9]+", "-", k).strip("-")
        with Image.open(src) as raw:
            w0, h0 = ImageOps.exif_transpose(raw).size
            widths = sorted({min(w, w0) for w in SIZES})
            targets = [out_dir / f"{slug}-{w}.webp" for w in widths]
            stale = [t for t in targets if not t.exists() or t.stat().st_mtime < src.stat().st_mtime]
            im = clean_copy(raw) if stale else None
        for w, t in zip(widths, targets):
            keep.add(t.name)
            if t in stale:
                h = round(h0 * w / w0)
                small = im.resize((w, h), Image.LANCZOS)
                small.save(t, "WEBP", quality=80, method=6)   # ni exif ni xmp transmis
                report["regenerees"] += 1
            else:
                report["a_jour"] += 1
        # aperçu flou (20 px) et couleur dominante, à partir de la plus petite version
        with Image.open(out_dir / f"{slug}-{widths[0]}.webp") as s:
            tiny = s.convert("RGB").resize((20, max(1, round(20 * h0 / w0))), Image.LANCZOS)
            buf = io.BytesIO(); tiny.save(buf, "WEBP", quality=40)
            r, g, b = tiny.resize((1, 1), Image.LANCZOS).getpixel((0, 0))
        mid = min(widths, key=lambda w: abs(w - 1200))
        d = details.get(k, {})
        if not d.get("alt"):
            print(f"  ⚠ {aid}/{src.name} : texte alternatif manquant dans « details »")
        photo = {
            "cle": k,
            "fichier": src.name,
            "src": f"albums/{aid}/{slug}-{mid}.webp",
            "srcset": ", ".join(f"albums/{aid}/{slug}-{w}.webp {w}w" for w in widths),
            "width": mid,
            "height": round(h0 * mid / w0),
            "orientation": "paysage" if w0 > h0 * 1.05 else "portrait" if h0 > w0 * 1.05 else "carre",
            "apercu": "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode(),
            "couleur": f"#{r:02x}{g:02x}{b:02x}",
            "alt": d.get("alt") or f"À DÉCRIRE : photo de l'album {album['titre']}",
            "pointFocal": d.get("pointFocal", "50% 50%"),
        }
        if d.get("altEn"):
            photo["altEn"] = d["altEn"]                 # version anglaise du site
        if d.get("legende"):
            photo["legende"] = d["legende"]
        if d.get("legendeEn"):
            photo["legendeEn"] = d["legendeEn"]
        photos.append(photo)
        print(f"✓ {aid}/{src.name}")
    for old in out_dir.glob("*.webp"):
        if old.name not in keep:
            old.unlink()
    album["photos"] = photos
    if album.get("couverture") and album["couverture"] not in {p["cle"] for p in photos}:
        report["introuvables"].append(f"{aid} : couverture « {album['couverture']} » absente de l'album")
    print(f"{album['titre']} : {len(photos)} photo(s)\n")

DATA.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"WebP générés : {report['regenerees']}, déjà à jour : {report['a_jour']}")
if report["introuvables"]:
    print("\nINTROUVABLES (aucune photo de remplacement utilisée) :")
    for x in report["introuvables"]:
        print("  -", x)
for aid, names in report["non_utilisees"].items():
    print(f"\nNon utilisées dans l'album {aid} : {', '.join(names)}")
