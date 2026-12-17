/**
 * Carrousel de cartes photo posées sur une roue verticale dont on ne voit qu'un arc.
 * Réutilisable : un tableau de photos, une position continue, une géométrie.
 *
 *   const wheel = createArcCarousel(ul, photos, { visible: 2.5, levels: LEVELS });
 *   wheel.layout({ cx, cy, radius, step, cardW, tilt });  // à chaque redimensionnement
 *   wheel.set(pos);                                       // pos réel : 0 = 1re photo au centre
 *
 * Position relative d'une carte : k = i − pos, ramenée dans [−n/2, n/2[ (boucle infinie).
 *   k = 0   carte principale, à droite de l'arc (côté objectif), droite et nette
 *   k = +1  la suivante, au-dessus ; elle descend vers le centre quand pos augmente
 *   k = −1  la précédente, en dessous ; elle repart vers le bas
 * Au-delà de `visible`, la carte est cachée « derrière la roue » ; elle réapparaît
 * de l'autre côté : la boucle n'a ni début ni fin.
 *
 * Seuls transform, opacity et filter sont écrits ; aucune lecture du DOM par image.
 */
import { esc } from './utils.js';

/** Paliers de visibilité (|k| → valeurs), interpolés en continu entre eux. */
export const LEVELS_FULL = [
  { k: 0, opacity: 1, light: 1, scale: 1, blur: 0 },
  { k: 1, opacity: 0.55, light: 0.55, scale: 0.82, blur: 1 },
  { k: 2, opacity: 0.12, light: 0.3, scale: 0.68, blur: 3 },
  { k: 2.5, opacity: 0, light: 0.2, scale: 0.62, blur: 4 },
];
/** Variante compacte (téléphone) : seules les cartes ±1 se voient. */
export const LEVELS_COMPACT = [
  { k: 0, opacity: 1, light: 1, scale: 1, blur: 0 },
  { k: 1, opacity: 0.45, light: 0.45, scale: 0.82, blur: 1 },
  { k: 1.5, opacity: 0, light: 0.3, scale: 0.72, blur: 2 },
];

function sample(levels, a) {
  if (a >= levels[levels.length - 1].k) return levels[levels.length - 1];
  let j = 0;
  while (a > levels[j + 1].k) j++;
  const A = levels[j], B = levels[j + 1];
  const t = (a - A.k) / (B.k - A.k);
  const mix = (x, y) => x + (y - x) * t;
  return { opacity: mix(A.opacity, B.opacity), light: mix(A.light, B.light), scale: mix(A.scale, B.scale), blur: mix(A.blur, B.blur) };
}

export function createArcCarousel(list, photos, options = {}) {
  const n = photos.length;
  let levels = options.levels || LEVELS_FULL;
  let geo = { cx: 0, cy: 0, radius: 800, step: 0.3, cardW: 300, tilt: 0.5 };
  let pos = 0;

  list.innerHTML = photos.map((ph, i) => `
    <li class="arc-card" style="--i:${i}">
      <figure class="arc-card-inner">
        <img alt="${esc(ph.alt)}" width="${ph.width || 800}" height="${ph.height || 1000}"
          data-src="${esc(ph.src)}" ${ph.srcset ? `data-srcset="${esc(ph.srcset)}"` : ''}
          style="object-position:${esc(ph.focus || '50% 50%')};transform-origin:${esc(ph.focus || '50% 50%')};transform:scale(${ph.zoom || 1})"
          decoding="async">
        <span class="arc-card-sheen" aria-hidden="true"></span>
      </figure>
    </li>`).join('');
  const cards = [...list.children].map((el, i) => ({
    el,
    img: el.querySelector('img'),
    sheen: el.querySelector('.arc-card-sheen'),
    aspect: (photos[i].width || 4) / (photos[i].height || 5),
    zoom: photos[i].zoom || 1,
    last: '',
  }));

  /** Charge les photos (appelé quand l'accueil est prêt : la séquence de l'appareil passe d'abord). */
  function load() {
    cards.forEach((c) => {
      if (c.img.dataset.src) {
        if (c.img.dataset.srcset) c.img.srcset = c.img.dataset.srcset;
        c.img.src = c.img.dataset.src;
        delete c.img.dataset.src;
      }
    });
  }

  /** Nouvelle géométrie (pixels de la scène) ; tout est recalculé à partir de getLayout(). */
  function layout(g, lv) {
    geo = { ...geo, ...g };
    if (lv) levels = lv;
    const w = geo.cardW;
    const h = w * 1.25; // portrait 4:5
    cards.forEach((c) => {
      c.el.style.width = `${w}px`;
      c.el.style.height = `${h}px`;
      c.el.style.left = `${-w / 2}px`;
      c.el.style.top = `${-h / 2}px`;
      // photo servie à ~2× : on tient compte du zoom et du recadrage cover
      c.img.sizes = `${Math.round(w * c.zoom * Math.max(1, c.aspect / 0.8))}px`;
      c.last = '';
    });
    set(pos, true);
  }

  const wrap = (k) => ((((k + n / 2) % n) + n) % n) - n / 2;

  function set(p, force = false) {
    pos = p;
    const { cx, cy, radius, step, tilt } = geo;
    const maxK = levels[levels.length - 1].k;
    cards.forEach((c, i) => {
      const k = wrap(i - pos);
      const a = Math.abs(k);
      if (a >= maxK) {
        if (c.last !== 'hidden' || force) { c.el.style.visibility = 'hidden'; c.el.style.opacity = '0'; c.last = 'hidden'; }
        return;
      }
      const v = sample(levels, a);
      const th = k * step;                           // angle sur la roue (radians)
      const x = cx - radius * (1 - Math.cos(th));    // l'arc s'éloigne de l'objectif
      const y = cy - radius * Math.sin(th);          // k > 0 : au-dessus
      const rot = (-th * tilt * 180) / Math.PI;      // suit l'inclinaison de l'arc ; 0 au centre
      const key = `${x.toFixed(1)}|${y.toFixed(1)}|${a.toFixed(3)}`;
      if (key === c.last && !force) return;
      c.last = key;
      c.el.style.visibility = 'visible';
      c.el.style.zIndex = String(10 - Math.round(a * 3));
      c.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${rot.toFixed(2)}deg) scale(${v.scale.toFixed(3)})`;
      c.el.style.opacity = v.opacity.toFixed(3);
      c.img.style.filter = a < 0.002 ? 'none' : `brightness(${v.light.toFixed(3)}) blur(${v.blur.toFixed(2)}px)`;
      // reflet qui glisse sur la carte quand elle entre dans le faisceau
      const sheen = Math.max(0, 1 - a * 1.6);
      c.sheen.style.opacity = (sheen * (1 - sheen) * 2.4).toFixed(3);
      c.sheen.style.transform = `translate3d(0,${(k * 140).toFixed(1)}%,0)`;
    });
  }

  /** Photo affichée au centre (index dans photos). */
  const current = () => ((Math.round(pos) % n) + n) % n;

  return { layout, set, load, current, get pos() { return pos; }, count: n };
}
