# Guide de maintenance du site

Site vitrine sombre à accents émeraude : intro animée du logo, appareil photo 3D détouré piloté par le scroll, nom qui passe derrière l'appareil, roue de photos en arc éclairée par le faisceau de l'objectif, chiffres clés, galerie avec lightbox, témoignages, contact, et une page de réservation (`reserver.html`).

Stack : **Vite** + JavaScript vanilla, **GSAP + ScrollTrigger** (accueil épinglé, scrub), **Lenis** (défilement doux), séquence d'images sur `<canvas>` (procédé des pages produit Apple).

## Démarrer

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # site statique dans dist/ (index.html puis reserver.html)
npm run preview   # tester le build
```

**Ouvrir le site sans rien installer :** double-cliquer sur `dist/index.html` (ou `dist/reserver.html`) (et non sur le
`index.html` de la racine, qui est la source de développement et ne fonctionne qu'avec
`npm run dev`). Le build utilise des chemins relatifs et un script classique, il s'ouvre donc
directement depuis le disque, sans serveur (vérifié dans Chrome).

Le contenu de `dist/` se dépose tel quel sur n'importe quel hébergement statique (Netlify, Vercel, OVH, GitHub Pages…).

## Arborescence

```
index.html, reserver.html  les deux pages (SEO, Open Graph, JSON-LD, politique de sécurité)
src/
  data/                    contenus modifiables : albums.json, testimonials.json, contact.json,
                           hero.json (roue de l'accueil), frames-manifest.json (séquence de l'appareil)
  js/                      un module par section (hero, arcCarousel, nav, stats, gallery, lightbox,
                           testimonials, contact, intro, logo, booking-rules…)
  styles/                  variables.css, base.css, header.css, intro.css, hero.css, sections.css,
                           about.css, gallery.css, testimonials.css, contact.css, booking.css
  main.js, reserve.js      points d'entrée des deux pages
public/                    copié tel quel dans dist/ au build
  albums/<album>/          photos optimisées des albums (WebP 480/1200/2400, sans métadonnées)
  accueil/                 photos de la roue de l'accueil
  camera/desktop|mobile/   séquence détourée de l'appareil photo
  img/                     livres-emeraude.svg, og-image.jpg (partage 1200 × 630)
  config.js                adresse d'envoi du formulaire (modifiable sans recompiler)
  sitemap.xml, robots.txt, favicon.svg
photos/originales/         photos sources (non versionnées)
scripts/                   optimize-images.py, optimize-photos.py, detour-frames.py,
                           extract-frames.sh/.ps1, google-apps-script.gs
.github/                   workflows/deploy.yml (GitHub Pages), dependabot.yml
```

## Remplacer les photos

### Galerie : 3 albums (`src/data/albums.json`)

**Pour ajouter des photos, déposez-les dans `photos/originales/<album>/`, puis lancez `npm run optimize-images`.**

| Album | Dossier des originaux | Photos affichées (`selection`) |
|---|---|---|
| Mariage (`mariage`) | `photos/originales/mariage/` | M15, M14, M11 / M13, M6, M1 (liste fixe, dans cet ordre) |
| Collation de grade (`collation`) | `photos/originales/collation/` | collation2, puis toutes les autres par ordre numérique (`*`) |
| Séance shooting (`shooting`) | `photos/originales/autres/` | IMG_5760 (Carmelia) |

- **Ne jamais déposer de photos dans `dist/`** : ce dossier est vidé et recréé à chaque `npm run build`.
- `npm run optimize-images` (Python + Pillow : `pip install pillow` ; pour les `.heic` : `pip install pillow-heif`) :
  - crée `public/albums/<album>/<nom>-480.webp`, `-1200.webp` et `-2400.webp` (sans jamais agrandir) ; `public/` est copié tel quel dans `dist/` au build ;
  - applique l'orientation EXIF puis **supprime toutes les métadonnées** (EXIF, GPS, date, modèle d'appareil, XMP) ;
  - ne régénère pas les fichiers déjà à jour ;
  - calcule un aperçu flou de 20 px et la couleur dominante, affichés pendant le chargement ;
  - réécrit la liste `photos` de chaque album et signale les photos introuvables (sans jamais les remplacer) et celles du dossier qui ne sont pas affichées.
- Dans `src/data/albums.json`, pour chaque album :
  - `selection` : noms des photos dans l'ordre (casse, espaces et extension ignorés : `mariage15` trouve `Mariage15.jpeg`) ; `*` = toutes les autres photos du dossier, par ordre numérique ;
  - `couverture` : nom de la photo de couverture ;
  - `details` : pour chaque photo, `alt` (texte alternatif court et descriptif), `pointFocal` (« x% y% », pour que les visages ne soient pas coupés dans les cellules 4:5) et `legende` éventuelle.
- Affichage : grille de cellules 4:5, 3 colonnes (≥ 1024 px), 2 (600 à 1023 px), 1 (< 600 px), toujours dans l'ordre de lecture ; dernière rangée incomplète centrée. **Un album d'une seule photo** s'affiche automatiquement en grand, au format d'origine, avec sa légende (et `noteUnique`) ; il repasse en grille dès qu'on ajoute des photos.

**Fonctionnement :** un clic sur un album l'ouvre dans la page (la couverture s'agrandit en en-tête grâce à la View Transitions API, fondu sinon) ; l'adresse devient `#album-mariage`, `#album-collation` ou `#album-shooting`. On revient à la galerie par « ← Retour à la galerie », par Échap ou par le bouton retour du navigateur, et la page revient à la galerie, pas tout en haut. En bas de chaque album, des liens mènent aux deux autres.

### Roue de photos de l'accueil (`src/data/hero.json`)

5 cartes portrait 4:5 qui tournent en boucle : **Accueil5 → Accueil1 → Accueil2 → Accueil3 → Accueil4**, puis de nouveau Accueil5. La première est la carte principale au départ. Les originaux sont dans `photos/originales/accueil/` et ont été convertis avec :

```bash
python scripts/optimize-photos.py photos/originales/accueil accueil
```

Pour chaque carte, deux réglages de cadrage :

| Clé | Rôle | Exemple |
|---|---|---|
| `focus` | point focal (`object-position`) | `"50% 30%"` : visage dans le tiers haut |
| `zoom` | agrandissement autour de ce point (1 = cadrage simple) | `1.85` pour isoler un couple dans un collage |

La photo est toujours en `object-fit: cover` : jamais déformée. Ajouter ou retirer une carte ne demande que de modifier ce tableau (et `--cards` dans `hero.css` pour la longueur du scroll).

### Image de partage (réseaux sociaux)

`public/img/og-image.jpg` (1200 × 630) : trois photos de Grace (mariage, collation, studio). La remplacer par une autre image de même taille si besoin.

## Page de réservation (`reserver.html`)

On y accède par les trois boutons « Réserver maintenant » (menu, accueil, bas de page). Champs : prénom, nom, post-nom (facultatif), e-mail, WhatsApp, type d'événement et « Précisez » si « Autre ».

**Règle de contact :** au moins l'e-mail **ou** le numéro WhatsApp ; sinon l'envoi est bloqué. E-mail au format `nom@domaine.com` ; WhatsApp avec indicatif `+` et 8 à 15 chiffres (espaces, points et tirets acceptés, retirés à l'envoi).

Données envoyées en `POST`, au format JSON :

```json
{
  "prenom": "Awa", "nom": "Mbuyi", "postnom": "",
  "email": "", "whatsapp": "+243812345678",
  "typeEvenement": "Autre", "typeEvenementAutre": "Baptême",
  "dateEnvoi": "2026-12-17T09:30:00.000Z"
}
```

L'adresse d'envoi se règle dans **`public/config.js`** (`FORM_ENDPOINT`). Ce fichier est copié tel quel dans `dist/config.js` et se modifie sans recompiler. **Tant qu'il est vide, le formulaire est en mode test :** les données s'affichent dans la console du navigateur (F12) et la confirmation précise qu'aucune donnée n'a été envoyée.

Un champ caché anti-spam (honeypot) écarte les robots les plus simples.

### Relier le formulaire à Excel

**Piste 1 : Power Automate → Excel Online** (compte Microsoft 365)

1. Dans OneDrive, créer un classeur Excel avec un **tableau** (Insertion › Tableau) dont les colonnes sont : `dateEnvoi`, `prenom`, `nom`, `postnom`, `email`, `whatsapp`, `typeEvenement`, `typeEvenementAutre`.
2. Power Automate › Créer › Flux de cloud instantané › déclencheur **« Lors de la réception d'une requête HTTP »**. Dans « Schéma JSON du corps de la demande », coller l'exemple JSON ci-dessus via « Utiliser un exemple de charge utile ».
3. Ajouter une **Condition** qui reprend la validation côté serveur : `prenom` et `nom` non vides, et `email` **ou** `whatsapp` non vide. Branche « Non » : action **Réponse**, code 400.
4. Branche « Oui » : action Excel Online (Business) **« Ajouter une ligne dans un tableau »**, chaque colonne reliée au champ du même nom ; puis action **Réponse**, code 200, corps `{"ok": true}`.
5. Enregistrer, copier l'URL générée par le déclencheur dans `FORM_ENDPOINT`.

Attention : le déclencheur HTTP fait partie des connecteurs **Premium** de Power Automate (licence requise). Tester l'envoi depuis le site en ligne : si le navigateur bloque la requête (erreur CORS dans la console), ajouter dans l'action Réponse l'en-tête `Access-Control-Allow-Origin: *`.

**Piste 2 : Google Apps Script → Google Sheets** (gratuit, exportable en Excel)

1. Créer une feuille Google Sheets, puis Extensions › Apps Script.
2. Coller le contenu de `scripts/google-apps-script.gs`. Il applique les mêmes règles que le site (validation côté serveur), protège la feuille contre l'injection de formules et ajoute une ligne par demande.
3. Déployer › Nouveau déploiement › **Application Web**, « Exécuter en tant que : Moi », « Accès : Tout le monde ».
4. Dans `public/config.js` :
   ```js
   FORM_ENDPOINT: 'https://script.google.com/macros/s/…/exec',
   FORM_CONTENT_TYPE: 'text/plain;charset=utf-8',
   ```
   (`text/plain` évite la requête préalable CORS que Google n'accepte pas ; le contenu reste du JSON.)
5. Pour obtenir le fichier Excel : Fichier › Télécharger › Microsoft Excel (.xlsx).

## Témoignages (`src/data/testimonials.json`)

Chaque carte montre une **conversation recréée en HTML/CSS** (le message exact du client, fautes et emojis compris, avec l'heure), puis la **citation corrigée** dans la typographie du site. Aucune capture d'écran ni logo de messagerie.

```json
{
  "nom": "Nehemi Noti", "initiales": "NN", "evenement": "Collation de grade", "album": "collation",
  "heure": "06:26",
  "messageOriginal": "Texte exact, fautes comprises\n\nLes retours à la ligne sont gardés 🙏",
  "citation": "Texte corrigé pour le site.",
  "statut": "publie"
}
```

- `statut` : `"publie"` (bulle + citation) ou `"en_attente"` (animation « en train d'écrire », aucun texte affiché au nom du client). Une carte sans `messageOriginal` reste en attente.
- **Publier le témoignage d'Elie Ndualu** : coller son message dans `messageOriginal`, la version corrigée dans `citation`, l'heure dans `heure`, puis passer `statut` à `"publie"`. Rien d'autre à modifier.
- `album` relie la carte à l'album correspondant (lien « Voir l'album »).
- Disposition : mur 2 × 2 décalé (ordinateur), 2 colonnes (tablette), carrousel horizontal aimanté avec points (téléphone).

Ne publier un témoignage qu'avec l'accord du client.

## Français / anglais

- La langue est choisie par le sélecteur **FR / EN** de l'en-tête et se lit dans l'adresse : `?lang=en` pour l'anglais (ex. `…/GraceKiwa_Portfolio/?lang=en`), rien pour le français. Chaque version a donc son propre lien, déclaré aux moteurs de recherche (`hreflang`, `sitemap.xml`). Rien n'est enregistré dans le navigateur.
- **Textes des pages** : le HTML est la version française ; les éléments traduits portent `data-i18n="clé"` (contenu) ou `data-i18n-attr="attribut:clé"` (aria-label, placeholder, méta). Les textes anglais, et ceux produits par le JavaScript dans les deux langues, sont dans `src/data/i18n.json`.
- **Données** : champs anglais à côté des champs français — `titreEn`, `evenementsEn`, `noteUniqueEn`, et `altEn` / `legendeEn` dans `details` (`src/data/albums.json`, recopiés par `npm run optimize-images`) ; `evenementEn`, `citationEn` (`src/data/testimonials.json`) ; `altEn` (`src/data/hero.json`). Un champ anglais absent affiche le texte français.
- **Témoignages** : la bulle garde le message original (en français) ; en anglais, la citation est traduite et signalée « Translated from French ».
- **Réservation** : les libellés sont traduits, mais les données envoyées restent en français (type d'événement compris), pour que le stockage et la validation côté serveur ne changent pas.
- Pour ajouter un texte : lui donner une clé `data-i18n`, puis ajouter cette clé dans la partie `en` de `src/data/i18n.json`.

## Coordonnées (`src/data/contact.json`)

| Clé | Valeur actuelle | Rôle |
|---|---|---|
| `email` | `gracekiwa20@gmail.com` | carte E-mail (lien `mailto:`) |
| `phone` | `+243828384890` | lien `tel:` (sans espaces) |
| `phoneDisplay` | `+243 828 384 890` | numéro affiché |

La section « Me contacter » affiche deux cartes (e-mail, téléphone) : toute la carte ouvre l'application, et un bouton « Copier » met la valeur dans le presse-papiers. Les mêmes coordonnées apparaissent en bas du menu mobile. Penser à mettre à jour `email` et `telephone` dans les données structurées (JSON-LD) de `index.html` si elles changent.

## Séquence de l'appareil photo (détourée)

Pour que le nom passe **derrière** l'appareil, les images de la vidéo sont détourées (canal alpha). Les 97 frames JPG fournies ont été traitées avec :

```bash
pip install "rembg[cpu]" pillow
python scripts/detour-frames.py
```

Le script produit `public/camera/desktop/` (97 WebP de 1280 px, transparents), `public/camera/mobile/` (49 WebP de 800 px, pour les téléphones) et met à jour `src/data/frames-manifest.json`. Les contours (poignée, objectif) ont été vérifiés sur fond ivoire : pas de halo ni de reste de fond. Aucun mode de fusion n'est utilisé pour simuler la transparence.

Il n'y a pas de série à 1600 px : les sources font 1280 × 720, et agrandir n'ajouterait aucun détail. Avec la **vidéo source** (recommandée, pour 120 à 180 frames en meilleure définition) : extraire les images avec `scripts/extract-frames.sh` ou `.ps1`, puis lancer `detour-frames.py` sur le dossier obtenu.

## Accueil et carrousel : réglages

Tout est dans `src/js/hero.js` et `src/styles/hero.css` :

- **Longueur du scroll** : variables `--seg-a` (nom), `--seg-b` (accroche), `--seg-c` (passage au carrousel), `--seg-step` (une carte), `--seg-e` (sortie) sur `.hero-track`, en `svh`. Le JS les relit : c'est la seule source de vérité.
- **`getLayout()`** calcule toute la géométrie à chaque redimensionnement, d'après la taille et la forme de l'écran (jamais le modèle d'appareil) :
  - **disposition en ligne** (ordinateur, tablette paysage, pliable ouvert) : « Grace » à gauche et « Kiwa » à droite, chacun caché à ~20 % derrière l'appareil ; carrousel à gauche, appareil à droite, objectif vers la roue ;
  - **disposition en colonne** (largeur < 600 px, ou écran plus haut que large avec un rapport < 0,7) : « Grace » au-dessus, l'appareil devant, « Kiwa » en dessous ; pour le carrousel, l'appareil en haut (~34 % de la hauteur), faisceau vers le bas, roue dessous.
- **Rayon et écart de la roue** : `radius` et `step` dans `getLayout()` (en ligne : `H * 0.8` et 56 % de la hauteur d'une carte ; en colonne : `W * 0.9` et 39 %).
- **Visibilité des cartes** : tableaux `LEVELS_FULL` (0 / ±1 / ±2) et `LEVELS_COMPACT` (téléphone : ±1 seulement) dans `arcCarousel.js`, interpolés en continu.
- **Aimantation** : à l'arrêt du scroll, la roue se cale sur la carte la plus proche (`snap()` dans `hero.js`).
- **Écran tactile** : le glissement vertical fait tourner la roue (c'est le scroll de la page) ; sans interaction pendant 4,5 s, la roue avance seule d'une carte.
- **Pliable ouvert / fermé, rotation** : la position est retenue en « segment + avancée » et restaurée après le recalcul (même carte principale, même pose de l'appareil, pas d'intro rejouée). Charnière : si le navigateur expose deux segments côte à côte, la carte principale reste dans celui de gauche.
- `LENS_KEYS` : position et orientation de l'objectif relevées sur la vidéo. **À ajuster si la vidéo change.**

Tout dépend de la position du scroll : en remontant, la roue tourne dans l'autre sens et l'appareil revient à sa pose de départ.

**Sortie de l'accueil :** l'appareil et la roue montent et s'effacent pendant que la section « À propos » arrive.

## Accessibilité et performance

- `prefers-reduced-motion` : pas d'intro, pas d'épinglage ni de scrub ; nom et appareil fixes, les 5 cartes affichées en colonne (en rangée sur grand écran), chiffres affichés directement.
- Menu sous 1024 px : panneau en `role="dialog"` `aria-modal`, focus piégé, Échap, fermeture par le fond ou par glissement, défilement bloqué ; zones sûres de l'iPhone (`env(safe-area-inset-*)`, `viewport-fit=cover`).
- Lien d'évitement, focus visible émeraude, textes alternatifs, lightbox en `<dialog>` natif (focus piégé, Échap, flèches, swipe).
- Seuls `transform`, `opacity` et `filter` sont animés. Les apparitions ponctuelles passent par IntersectionObserver et des transitions CSS.
- Formulaire : libellés visibles, erreurs sous chaque champ (en temps réel après la première tentative), champs de 48 px de haut et texte en 16 px (pas de zoom automatique sur iPhone), focus placé sur le premier champ en erreur.
- Lighthouse (build de production servi par `vite preview`, mesuré en local ; performance / accessibilité / bonnes pratiques / SEO) :
  - accueil : **ordinateur 99 / 100 / 100 / 100**, **mobile 93 / 100 / 100 / 100** ;
  - réservation : **ordinateur 100 / 100 / 100 / 100**, **mobile 99 / 100 / 100 / 100**.
  Le score mobile de l'accueil varie d'un passage à l'autre (90 à 96 lors des mesures de l'étape 1).

Les points en attente sont marqués `TODO` dans le code et dans les fichiers de données.
