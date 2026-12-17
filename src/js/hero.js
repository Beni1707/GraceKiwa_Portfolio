/**
 * Section 1 : Accueil épinglée, de l'apparition du nom au carrousel en arc.
 *
 * Le scroll de la piste (.hero-track) est découpé en segments, déclarés une seule fois
 * en CSS (variables --seg-* dans hero.css) et relus ici :
 *
 *   A  nom en profondeur : « Grace » et « Kiwa » passent derrière l'appareil (détouré)
 *   B  l'accroche et « Réserver maintenant » apparaissent sous l'appareil
 *   C  les textes s'effacent ; l'appareil se place à côté de la roue, objectif vers elle
 *   D  la roue de photos tourne (une carte par tranche de scroll, un tour complet),
 *      avec aimantation sur la carte la plus proche
 *   E  sortie : l'appareil et la roue montent pendant que « À propos » arrive
 *
 * Toute la géométrie vient de getLayout(), recalculée à chaque redimensionnement
 * (y compris l'ouverture / fermeture d'un téléphone pliable, sans perdre sa place).
 * Tout dépend de p (progression du scroll) : le mouvement est réversible.
 */
import { gsap, ScrollTrigger, getLenis } from './smooth.js';
import { FrameSequence } from './frames.js';
import { createArcCarousel, LEVELS_FULL, LEVELS_COMPACT } from './arcCarousel.js';
import { clamp, lerp, ss, range, easeInOut, isMobile, isFinePointer } from './utils.js';
import manifest from '../data/frames-manifest.json';
import heroData from '../data/hero.json';
import { loc } from './i18n.js';

/* ── Position de l'objectif dans la vidéo (relevée sur les frames, coordonnées 0→1) ──
 * yaw : orientation de l'objectif (° ; 0 = face à nous, négatif = vers la gauche) */
const LENS_KEYS = [
  { t: 0.0, x: 0.31, y: 0.64, yaw: -35 },
  { t: 0.125, x: 0.36, y: 0.63, yaw: -15 },
  { t: 0.25, x: 0.4, y: 0.64, yaw: 5 },
  { t: 0.375, x: 0.43, y: 0.65, yaw: 12 },
  { t: 0.5, x: 0.415, y: 0.65, yaw: 10 },
  { t: 0.625, x: 0.39, y: 0.64, yaw: 0 },
  { t: 0.75, x: 0.33, y: 0.62, yaw: -30 },
  { t: 0.875, x: 0.24, y: 0.61, yaw: -55 },
  { t: 1.0, x: 0.2, y: 0.6, yaw: -80 },
];

/* Silhouette du boîtier dans une frame détourée (mesurée sur la séquence) */
const BODY = { x0: 0.22, x1: 0.77, y0: 0.16, y1: 0.88 };
const BODY_W = BODY.x1 - BODY.x0;
const BODY_RATIO = ((BODY.y1 - BODY.y0) * 720) / (BODY_W * 1280); // hauteur / largeur ≈ 0,74
const BODY_CX = (BODY.x0 + BODY.x1) / 2;
const BODY_CY = (BODY.y0 + BODY.y1) / 2;
/* Frame utilisée pendant le carrousel : objectif vers la gauche (ligne) ou légèrement tourné (colonne) */
const FP_ROW = 1;
const FP_COLUMN = 0.69;

/** Même condition que hero.css : composition verticale (téléphone, tablette portrait, pliable fermé). */
const COLUMN_MQ = '(max-width: 599px), (max-aspect-ratio: 699/1000)';

export function initHero({ reduced }) {
  const section = document.querySelector('#accueil');
  const track = section.parentElement;
  const stage = section.querySelector('.hero-stage');
  const cam = section.querySelector('.hero-camera');
  const halo = section.querySelector('.hero-halo');
  const canvas = section.querySelector('.hero-canvas');
  const ctx = canvas.getContext('2d', { alpha: true });
  const beam = section.querySelector('.hero-beam');
  const glow = section.querySelector('.hero-lens-glow');
  const kicker = section.querySelector('.hero-kicker');
  const name = section.querySelector('.hero-name');
  const wordG = section.querySelector('.hero-word--g');
  const wordK = section.querySelector('.hero-word--k');
  const pitch = section.querySelector('.hero-pitch');
  const tagline = pitch.querySelector('.hero-tagline');
  let docked = false;   // accroche dans la colonne de gauche (carrousel, disposition en ligne)
  const hint = section.querySelector('.hero-hint');
  const arc = section.querySelector('.hero-arc');
  const header = document.querySelector('.site-header');

  const columnMQ = matchMedia(COLUMN_MQ);
  const seq = new FrameSequence(isMobile() ? 'mobile' : 'desktop');
  const srcW = seq.variant === 'mobile' ? manifest.mobileWidth || 720 : 1280;
  const alpha = !!manifest.alpha;

  const wheel = createArcCarousel(arc, heroData.cards.map((c) => ({ ...c, alt: loc(c, 'alt') })));

  const revealName = () => section.classList.add('is-revealed');

  /* ── Géométrie ── */
  let W = 0, H = 0, CW = 0, CH = 0, dpr = 1, base = 0, L = null, seg = null;

  /** Segments du scroll, lus dans le CSS (une seule source de vérité). */
  function readSegments() {
    const cs = getComputedStyle(track);
    const v = (n) => parseFloat(cs.getPropertyValue(n)) || 0;
    const a = v('--seg-a'), b = v('--seg-b'), c = v('--seg-c'), step = v('--seg-step'), e = v('--seg-e');
    const n = wheel.count;
    const total = a + b + c + step * n + e;
    const at = (x) => x / total;
    return { A: at(a), B: at(a + b), C: at(a + b + c), D: at(a + b + c + step * n), n };
  }

  /** Mesures de texte (lectures DOM, seulement au redimensionnement). */
  function measure() {
    name.style.setProperty('--name-fit', '1');
    return {
      gW: wordG.offsetWidth, kW: wordK.offsetWidth, wordH: wordG.offsetHeight,
      kickerH: kicker.offsetHeight, pitchH: pitch.offsetHeight,
      top: header ? header.offsetHeight : 72,
    };
  }

  /**
   * Toute la mise en page de l'accueil, en pixels de la scène, à partir de la taille
   * et de la forme de l'écran (jamais du modèle d'appareil).
   */
  function getLayout() {
    W = stage.clientWidth;
    H = stage.clientHeight;
    const column = columnMQ.matches;
    const m = measure();
    const pad = Math.max(20, Math.min(72, W * 0.05));
    const out = { column, W, H };

    if (!column) {
      /* ── Ordinateur, tablette paysage, pliable ouvert : une ligne ── */
      const compact = W < 1280;
      const avH = H - m.top - 10 - m.kickerH - 14 - 22 - m.pitchH - 34;
      let bodyW = Math.min(W * (compact ? 0.46 : 0.42), avH / BODY_RATIO);
      // le nom chevauche l'appareil d'environ 20 % de chaque mot
      let fit = 1;
      const words = m.gW + m.kW;
      const spreadX = W * 0.02;                 // parallaxe : les mots s'écartent un peu au scroll
      const room = W - 2 * pad - 2 * spreadX;
      if (bodyW + 0.8 * words > room) {
        fit = (room - bodyW) / (0.8 * words);
        if (fit < 0.72) { fit = 0.72; bodyW = room - 0.8 * words * fit; }
      }
      const gW = m.gW * fit, kW = m.kW * fit, wordH = m.wordH * fit;
      const bodyH = bodyW * BODY_RATIO;
      const block = m.kickerH + 14 + bodyH + 22 + m.pitchH;
      const y0 = m.top + 10 + Math.max(0, (H - m.top - 44 - block) / 2);
      const camCY = y0 + m.kickerH + 14 + bodyH / 2;
      const fwA = bodyW / BODY_W;
      Object.assign(out, {
        fit, fwA,
        camA: { x: W / 2 - (BODY_CX - 0.5) * fwA, y: camCY - (BODY_CY - 0.5) * fwA * 0.5625 },
        kickerY: y0,
        pitchY: y0 + m.kickerH + 14 + bodyH + 22,
        g: { x: W / 2 - bodyW / 2 + 0.17 * gW - gW, y: camCY - wordH * 0.56, from: [bodyW / 2 + 0.3 * gW, 0] },
        k: { x: W / 2 + bodyW / 2 - 0.17 * kW, y: camCY - wordH * 0.56, from: [-(bodyW / 2 + 0.3 * kW), 0] },
        spread: [spreadX, 0],
      });

      /* Carrousel : appareil à droite, objectif tourné vers la roue à gauche */
      const bodyWD = Math.min(W * 0.3, (H * 0.42) / BODY_RATIO);
      const fwD = bodyWD / 0.55;
      const lensY = H * 0.53;
      const camD = { x: W - pad - (0.74 - 0.5) * fwD, y: lensY - (0.6 - 0.5) * fwD * 0.5625 };
      const lensX = camD.x + (0.2 - 0.5) * fwD;
      const gap = Math.max(36, W * 0.045);
      let cardW = Math.min(clamp(W * 0.26, 220, 380), (H * 0.56) / 1.25);
      cardW = Math.min(cardW, lensX - gap - pad);
      let cx = lensX - gap - cardW / 2;
      // pliable avec charnière verticale : la carte principale reste dans le segment de gauche
      const segs = window.viewport?.segments;
      if (segs && segs.length === 2 && segs[0].width < W) cx = Math.min(cx, segs[0].width / 2);
      const cardH = cardW * 1.25;
      const radius = H * 0.8;
      Object.assign(out, {
        fwD, camD, fpD: FP_ROW,
        wheel: { cx, cy: lensY, radius, step: Math.asin(clamp((0.56 * cardH) / radius, 0, 0.9)), cardW, tilt: 0.35 },
        levels: LEVELS_FULL,
      });
    } else {
      /* ── Téléphone, tablette portrait, pliable fermé : composition verticale ── */
      let fit = 1;
      let wordH = m.wordH;
      const fixed = () => m.kickerH + 10 + 1.6 * wordH + 20 + m.pitchH;
      const avail = H - m.top - 24;
      let bodyW = Math.min(W * 0.86, (H * 0.48) / BODY_RATIO);
      if (fixed() + bodyW * BODY_RATIO > avail) {
        bodyW = Math.max(W * 0.5, (avail - fixed()) / BODY_RATIO);
        if (fixed() + bodyW * BODY_RATIO > avail) {
          fit = Math.max(0.7, (avail - bodyW * BODY_RATIO - m.kickerH - 26 - m.pitchH) / (1.6 * m.wordH));
          wordH = m.wordH * fit;
        }
      }
      const bodyH = bodyW * BODY_RATIO;
      const block = fixed() + bodyH;
      const y0 = m.top + 8 + Math.max(0, (avail - block) * 0.45);
      const gTop = y0 + m.kickerH + 10;
      const bodyTop = gTop + 0.8 * wordH;
      const camCY = bodyTop + bodyH / 2;
      const kTop = bodyTop + bodyH - 0.2 * wordH;
      const fwA = bodyW / BODY_W;
      Object.assign(out, {
        fit, fwA,
        camA: { x: W / 2 - (BODY_CX - 0.5) * fwA, y: camCY - (BODY_CY - 0.5) * fwA * 0.5625 },
        kickerY: y0,
        pitchY: kTop + wordH + 20,
        g: { x: W / 2 - (m.gW * fit) / 2, y: gTop, from: [0, wordH * 0.85] },
        k: { x: W / 2 - (m.kW * fit) / 2, y: kTop, from: [0, -wordH * 0.85] },
        spread: [0, H * 0.025],
      });

      /* Carrousel : appareil en haut (~34 % de la hauteur), faisceau vers le bas, roue dessous */
      const camZone = H * 0.34 - m.top;
      const bodyWD = Math.min(W * 0.62, (camZone * 0.92) / BODY_RATIO);
      const fwD = bodyWD / BODY_W;
      const camD = { x: W / 2 + 0.1 * fwD, y: m.top + camZone / 2 - (BODY_CY - 0.5) * fwD * 0.5625 + 6 };
      // la carte +1 dépasse d'environ 30 % au-dessus de la principale, juste sous l'appareil ;
      // la carte −1 fait de même en dessous
      const cardW = Math.min(W * 0.64, (H * 0.66 - 18) / 1.6 / 1.25);
      const cardH = cardW * 1.25;
      const cy = H * 0.34 + 8 + 0.8 * cardH;
      const radius = W * 0.9;
      Object.assign(out, {
        fwD, camD, fpD: FP_COLUMN,
        wheel: { cx: W / 2 + W * 0.03, cy, radius, step: Math.asin(clamp((0.39 * cardH) / radius, 0, 0.9)), cardW, tilt: 0.25 },
        levels: LEVELS_COMPACT,
      });
    }
    return out;
  }

  function applyLayout() {
    L = getLayout();
    seg = readSegments();
    name.style.setProperty('--name-fit', L.fit.toFixed(3));
    section.classList.toggle('is-column', L.column);
    // positions des mots, de « Photographe » et de l'accroche
    const place = (el, x, y) => { el.style.left = `${x}px`; el.style.top = `${y}px`; };
    place(wordG, L.g.x, L.g.y);
    place(wordK, L.k.x, L.k.y);
    wordG.style.setProperty('--from-x', `${L.g.from[0]}px`);
    wordG.style.setProperty('--from-y', `${L.g.from[1]}px`);
    wordK.style.setProperty('--from-x', `${L.k.from[0]}px`);
    wordK.style.setProperty('--from-y', `${L.k.from[1]}px`);
    kicker.style.top = `${L.kickerY}px`;
    pitch.style.top = `${L.pitchY}px`;
    // canvas : la frame est dessinée à la plus grande taille utile, puis réduite par transform
    CW = cam.clientWidth;
    CH = cam.clientHeight;
    base = Math.max(L.fwA, L.fwD);
    dpr = Math.min(devicePixelRatio || 1, 2, Math.max(1, srcW / base));
    canvas.width = Math.round(CW * dpr);
    canvas.height = Math.round(CH * dpr);
    wheel.layout(L.wheel, L.levels);
    L.dock = L.column ? null : measureDock();
  }

  /**
   * Accroche « amarrée » à gauche pendant le carrousel (disposition en ligne seulement).
   * On mesure ses deux états réels : sous l'appareil (centrée) et dans la colonne de gauche
   * (alignée à gauche, centrée verticalement sur la carte principale, 4 lignes au plus).
   */
  function measureDock() {
    const pad = Math.max(20, Math.min(72, W * 0.05));
    const g = L.wheel;
    // bord gauche des cartes visibles (principale et ±1, plus petites et en retrait sur l'arc)
    const dx1 = g.radius * (1 - Math.cos(g.step));
    const left = Math.min(g.cx - g.cardW / 2, g.cx - dx1 - 0.41 * g.cardW) - 40;
    const w2 = Math.min(460, left - pad - 22);
    if (w2 < 230) return null;                   // colonne trop étroite : simple fondu
    const f1 = parseFloat(getComputedStyle(tagline).fontSize);
    pitch.style.setProperty('--dock-x', `${pad + 22}px`);
    pitch.style.setProperty('--dock-w', `${w2}px`);
    let f2 = clamp(W * 0.03, 28, 44);
    pitch.classList.add('is-docked');
    for (;;) {
      pitch.style.setProperty('--dock-f', `${f2}px`);
      if (tagline.offsetHeight <= f2 * 1.22 * 4 + 2 || f2 <= 22) break;   // 4 lignes au plus
      f2 -= 2;
    }
    const r2 = { x: pad + 22, w: pitch.offsetWidth, h: pitch.offsetHeight };
    r2.y = g.cy - r2.h / 2;                          // centrée sur la carte principale
    pitch.classList.remove('is-docked');
    docked = false;
    const r1 = { w: pitch.offsetWidth, h: pitch.offsetHeight, y: L.pitchY };
    r1.x = W / 2 - r1.w / 2;
    return { r1, r2, k: f2 / f1 };
  }

  /** Dessine une frame au centre du canvas (fond transparent si la séquence est détourée). */
  function drawFrame(img) {
    const fw = base, fh = base * 0.5625;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, CW, CH);
    ctx.drawImage(img, (CW - fw) / 2, (CH - fh) / 2, fw, fh);
    if (alpha) return;
    // ancienne séquence non détourée : fondu elliptique dans le fond de page
    ctx.globalCompositeOperation = 'destination-in';
    ctx.save();
    ctx.translate(CW / 2, CH / 2);
    ctx.scale(1, 0.5625);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, fw / 2);
    g.addColorStop(0.6, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-fw, -fw, fw * 2, fw * 2);
    ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
  }

  function lensAt(t) {
    let k = 0;
    while (k < LENS_KEYS.length - 2 && t > LENS_KEYS[k + 1].t) k++;
    const a = LENS_KEYS[k], b = LENS_KEYS[k + 1];
    const u = clamp((t - a.t) / (b.t - a.t));
    return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), yaw: lerp(a.yaw, b.yaw, u) };
  }

  /* ── Chorégraphie : fonctions pures de p ── */
  const frameProgress = (p) =>
    p <= seg.A ? lerp(0, 0.375, range(0, seg.A, p))
      : p <= seg.B ? lerp(0.375, 0.625, range(seg.A, seg.B, p))
        : lerp(0.625, L.fpD, easeInOut(range(seg.B, seg.C, p)));

  /** Pose de l'appareil : centre de la frame (px), échelle par rapport à `base`, opacité. */
  function cameraPose(p) {
    const t = easeInOut(range(seg.B + (seg.C - seg.B) * 0.15, seg.C, p));
    const exit = easeInOut(range(seg.D, 1, p));
    const fw = lerp(L.fwA, L.fwD, t);
    return {
      x: lerp(L.camA.x, L.camD.x, t),
      y: lerp(L.camA.y, L.camD.y, t) - exit * 0.7 * H,
      scale: (fw / base) * (1 - 0.45 * exit),
      opacity: 1 - range(seg.D + (1 - seg.D) * 0.35, 1, p),
      exit,
    };
  }

  /** Roue : position continue (0 = Accueil5 au centre), plus la rotation automatique éventuelle. */
  const auto = { v: 0 };
  const wheelPos = (p) => lerp(-0.6, 0, ss(seg.B, seg.C, p)) + range(seg.C, seg.D, p) * seg.n + auto.v;

  /* ── Rendu d'un état ── */
  const f1 = (v) => v.toFixed(1);
  const f3 = (v) => v.toFixed(3);
  const fx = (el, op, x, y, blur) => {
    el.style.opacity = f3(op);
    el.style.transform = `translate3d(${f1(x)}px,${f1(y)}px,0)`;
    el.style.filter = blur > 0.01 ? `blur(${blur.toFixed(2)}px)` : 'none';
    el.style.visibility = op > 0.001 ? 'visible' : 'hidden';
  };
  let currentFrame = -1;
  let lastP = 0;

  function render(p) {
    lastP = p;
    const fp = frameProgress(p);
    const pose = cameraPose(p);

    // 1. Appareil (plan 3) et halo (plan 1)
    const idx = Math.round(fp * (seq.count - 1));
    if (idx !== currentFrame) {
      const img = seq.nearest(idx);
      if (img) { drawFrame(img); currentFrame = seq.images[idx] ? idx : -1; }
    }
    const tx = pose.x - W / 2, ty = pose.y - H / 2;
    cam.style.transform = `translate3d(${f1(tx)}px,${f1(ty)}px,0) scale(${f3(pose.scale)})`;
    cam.style.opacity = f3(pose.opacity);
    halo.style.transform = `translate3d(${f1(pose.x)}px,${f1(pose.y)}px,0) scale(${f3(pose.scale * base / 1000)})`;
    halo.style.opacity = f3(pose.opacity * (1 - 0.5 * range(seg.B, seg.C, p)));

    // 2. Nom (plan 2) : parallaxe légère, puis effacement
    const out = ss(seg.B + (seg.C - seg.B) * 0.02, seg.B + (seg.C - seg.B) * 0.45, p);
    const spread = ss(0, seg.B, p) + out * 0.6;
    fx(wordG, 1 - out, -L.spread[0] * spread, -L.spread[1] * spread, 10 * out);
    fx(wordK, 1 - out, L.spread[0] * spread, L.spread[1] * spread, 10 * out);
    fx(kicker, 1 - out, 0, -16 * out, 0);
    // 3. Accroche + bouton, sous l'appareil
    const tagIn = ss(seg.A * 0.55, seg.A + (seg.B - seg.A) * 0.35, p);
    if (L.dock) renderDock(p, tagIn);
    else fx(pitch, tagIn * (1 - out), 0, (1 - tagIn) * 26 - out * 20, 10 * (1 - tagIn) + 6 * out);
    hint.style.opacity = f3(1 - ss(0, seg.A * 0.25, p));

    // 4. Roue de photos (devant le nom, derrière l'appareil)
    const show = ss(seg.B + (seg.C - seg.B) * 0.4, seg.C, p) * (1 - ss(seg.D + (1 - seg.D) * 0.45, 1, p));
    arc.style.opacity = f3(show);
    arc.style.visibility = show > 0.001 ? 'visible' : 'hidden';
    arc.style.transform = `translate3d(0,${f1(-pose.exit * 0.45 * H)}px,0)`;
    if (show > 0.001) wheel.set(wheelPos(p));

    // 5. Faisceau : de l'objectif vers la carte principale
    const lens = lensAt(fp);
    const lx = pose.x + (lens.x - 0.5) * base * pose.scale;
    const ly = pose.y + (lens.y - 0.5) * base * 0.5625 * pose.scale;
    const card = { x: L.wheel.cx, y: L.wheel.cy - pose.exit * 0.45 * H };
    const aim = (Math.atan2(card.y - ly, card.x - lx) * 180) / Math.PI;
    const len = Math.hypot(card.x - lx, card.y - ly);
    const beamOn = show * ss(seg.C - (seg.C - seg.B) * 0.2, seg.C, p);
    beam.style.transform = `translate3d(${f1(lx)}px,${f1(ly)}px,0) rotate(${f1(aim)}deg)`;
    beam.style.setProperty('--beam-len', `${f1(len + L.wheel.cardW * 0.6)}px`);
    beam.style.opacity = f3(beamOn);
    glow.style.transform = `translate3d(${f1(lx)}px,${f1(ly)}px,0)`;
    glow.style.opacity = f3(beamOn);
  }

  /**
   * Accroche : même élément, déplacé de sous l'appareil vers la colonne de gauche (FLIP lié
   * au scroll). Le centre et la taille apparente varient en continu ; à mi-course, l'élément
   * passe de sa mise en page « centrée » à sa mise en page « colonne » (retour à la ligne
   * différent), compensé par une transformation inverse et adouci par une légère baisse
   * d'opacité. Immobile pendant le carrousel, effacé avec lui en fin de section.
   */
  function renderDock(p, tagIn) {
    const { r1, r2, k } = L.dock;
    const t = easeInOut(range(seg.B + (seg.C - seg.B) * 0.05, seg.C, p));
    const c1x = r1.x + r1.w / 2, c1y = r1.y + r1.h / 2;
    const c2x = r2.x + r2.w / 2, c2y = r2.y + r2.h / 2;
    const cx = lerp(c1x, c2x, t), cy = lerp(c1y, c2y, t);
    const size = lerp(1, k, t);                       // taille apparente, par rapport à l'état 1
    const want = t >= 0.5;
    if (want !== docked) {
      docked = want;
      pitch.classList.toggle('is-docked', docked);
      pitch.style.top = `${docked ? r2.y : r1.y}px`;
    }
    const dx = docked ? cx - c2x : cx - c1x;
    const dy = (docked ? cy - c2y : cy - c1y) + (1 - tagIn) * 26;
    const sc = docked ? size / k : size;
    const swap = 1 - Math.min(1, Math.abs(t - 0.5) * 2.4); // 1 au moment de l'échange
    const exit = ss(seg.D + (1 - seg.D) * 0.45, 1, p);     // s'efface avec le carrousel
    const op = tagIn * (1 - 0.45 * swap) * (1 - exit);
    pitch.style.opacity = f3(op);
    pitch.style.transform = `translate3d(${f1(dx)}px,${f1(dy - exit * 0.45 * H)}px,0) scale(${f3(sc)})`;
    const blur = 10 * (1 - tagIn) + 2.5 * swap;
    pitch.style.filter = blur > 0.01 ? `blur(${blur.toFixed(2)}px)` : 'none';
    pitch.style.visibility = op > 0.001 ? 'visible' : 'hidden';
    pitch.style.setProperty('--dock-line', f3(ss(0.7, 1, t)));
  }

  /* ── Mode « moins d'animations » : composition fixe, cartes en colonne ── */
  if (reduced) {
    section.classList.add('is-static', 'is-revealed');
    wheel.load();
    const mid = Math.round(seq.count * 0.55);
    const draw = () => {
      CW = cam.clientWidth; CH = cam.clientHeight;
      base = Math.min(CW / BODY_W, (CH / BODY_RATIO / BODY_W) * 0.98) * 0.98;
      dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(CW * dpr); canvas.height = Math.round(CH * dpr);
      const img = seq.nearest(mid);
      if (img) drawFrame(img);
    };
    seq.onFrameLoaded = (i) => { if (i === mid) draw(); };
    seq.fetch(mid);
    new ResizeObserver(draw).observe(cam);
    return { ready: Promise.resolve(), revealName };
  }

  /* ── Parallaxe à la souris : désactivée sur les écrans tactiles ── */
  if (isFinePointer()) {
    const to = gsap.quickTo(arc, 'x', { duration: 1.2, ease: 'power3.out' });
    stage.addEventListener('pointermove', (e) => to(-(e.clientX / W - 0.5) * 14));
  }

  /* ── Mise en place ── */
  applyLayout();
  seq.onFrameLoaded = (i) => {
    const want = Math.round(frameProgress(lastP) * (seq.count - 1));
    if (currentFrame !== want && Math.abs(i - want) <= Math.abs((currentFrame < 0 ? 999 : currentFrame) - want)) {
      currentFrame = -1;
      render(lastP);
    }
  };
  // la séquence de l'appareil d'abord, les photos de la roue ensuite
  const ready = seq.load().then(() => { render(lastP); });
  addEventListener('load', () => (window.requestIdleCallback || setTimeout)(() => wheel.load()), { once: true });

  const state = { p: 0 };
  const tween = gsap.to(state, {
    p: 1,
    ease: 'none',
    // La hauteur de scroll est réservée en CSS (.hero-track) : pas de décalage de mise en page.
    scrollTrigger: {
      trigger: track,
      start: 'top top',
      end: 'bottom bottom',
      pin: section,
      pinSpacing: false,
      scrub: 0.8,
      invalidateOnRefresh: true,
    },
    onUpdate: () => render(state.p),
  });
  const st = tween.scrollTrigger;

  /* ── Aimantation : à l'arrêt du scroll, la roue se cale sur la carte la plus proche ── */
  const lenis = getLenis();
  let snapTimer = 0;
  let snapping = false;
  let lastInput = performance.now();
  const scrollFor = (p) => st.start + p * (st.end - st.start);
  function snap() {
    if (!st.isActive) return;
    const p = st.progress;
    if (p <= seg.C || p >= seg.D) return;
    const pos = range(seg.C, seg.D, p) * seg.n;
    const target = Math.round(pos);
    if (Math.abs(pos - target) < 0.02) return;
    const y = scrollFor(seg.C + (target / seg.n) * (seg.D - seg.C));
    snapping = true;
    const done = () => { snapping = false; };
    if (lenis) lenis.scrollTo(y, { duration: 0.7, easing: (t) => 1 - Math.pow(1 - t, 3), onComplete: done });
    else { window.scrollTo({ top: y, behavior: 'smooth' }); setTimeout(done, 700); }
  }
  const onScroll = () => {
    lastInput = performance.now();
    if (snapping) return;
    clearTimeout(snapTimer);
    snapTimer = setTimeout(snap, 180);
  };
  if (lenis) lenis.on('scroll', onScroll); else addEventListener('scroll', onScroll, { passive: true });

  /* ── Écran tactile : rotation automatique lente si l'on ne touche à rien ── */
  if (matchMedia('(hover: none)').matches) {
    addEventListener('touchstart', () => { lastInput = performance.now(); }, { passive: true });
    let turning = false;
    setInterval(() => {
      const p = st.progress;
      if (turning || !st.isActive || p <= seg.C || p >= seg.D || performance.now() - lastInput < 4500) return;
      turning = true;
      gsap.to(auto, { v: Math.round(auto.v) + 1, duration: 1.1, ease: 'power2.inOut', onUpdate: () => render(state.p), onComplete: () => { turning = false; lastInput = performance.now(); } });
    }, 500);
  }

  /* ── Redimensionnement (dont pliable ouvert / fermé) : même endroit de l'histoire ── */
  let saved = null;
  ScrollTrigger.addEventListener('refreshInit', () => {
    saved = rememberPlace();
    applyLayout();
    currentFrame = -1;
  });
  ScrollTrigger.addEventListener('refresh', () => {
    restorePlace(saved);
    render(state.p);
  });

  /* Les segments n'ont pas les mêmes proportions selon la disposition : on retient
     « segment + avancée dans le segment » (même carte, même pose), pas la valeur brute de p. */
  const bounds = () => [0, seg.A, seg.B, seg.C, seg.D, 1];
  function toStory(p) {
    const b = bounds();
    let k = 0;
    while (k < 4 && p > b[k + 1]) k++;
    return { k, t: range(b[k], b[k + 1], p) };
  }
  function fromStory({ k, t }) {
    const b = bounds();
    return lerp(b[k], b[k + 1], t);
  }

  function rememberPlace() {
    if (!st) return null;
    if (scrollY < st.end) return { hero: true, story: toStory(state.p) };
    const secs = [...document.querySelectorAll('main > section:not(.hero), main > .cta-band, .site-footer')];
    const el = secs.filter((s) => s.offsetTop <= scrollY + 1).pop();
    return el ? { el, ratio: (scrollY - el.offsetTop) / Math.max(1, el.offsetHeight) } : null;
  }
  function restorePlace(place) {
    if (!place) return;
    const p = place.hero ? fromStory(place.story) : 0;
    const y = place.hero ? scrollFor(p) : place.el.offsetTop + place.ratio * place.el.offsetHeight;
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
    else window.scrollTo(0, y);
    if (place.hero) tween.progress(p); // pas de rattrapage animé : aucun saut visible
  }

  // regroupe les changements de taille (~150 ms) : rotation, pliable, fenêtre
  // clientWidth plutôt qu'innerWidth : sur mobile, un contenu encore trop large (l'ancien
  // épinglage) élargit innerWidth, et le rétrécissement passerait inaperçu
  const docEl = document.documentElement;
  let lastW = docEl.clientWidth, lastH = docEl.clientHeight, rTimer = 0;
  ScrollTrigger.config({ autoRefreshEvents: 'visibilitychange,DOMContentLoaded,load' });
  // (événement resize plutôt qu'un ResizeObserver sur la page : celui-ci se déclencherait
  //  à chaque image chargée, la page changeant de hauteur)
  addEventListener('resize', () => {
    clearTimeout(rTimer);
    rTimer = setTimeout(() => {
      const w = docEl.clientWidth, h = docEl.clientHeight;
      // la barre d'adresse mobile qui se replie ne change que la hauteur, de peu : on l'ignore
      if (w === lastW && Math.abs(h - lastH) < 120) return;
      lastW = w; lastH = h;
      ScrollTrigger.refresh();
    }, 150);
  });
  // la police du nom change sa largeur : si elle arrive après le chargement de la page
  // (sinon le recalcul de « load » suffit), on recale une fois
  let loaded = document.readyState === 'complete';
  addEventListener('load', () => { loaded = true; }, { once: true });
  document.fonts?.ready.then(() => { if (loaded) ScrollTrigger.refresh(); });

  render(0);
  return { ready, revealName, wheel };
}
