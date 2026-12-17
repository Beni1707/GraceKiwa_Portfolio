/** Petites fonctions partagées. */

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
/** Progression 0→1 de v entre a et b, lissée (smoothstep). */
export const ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Progression linéaire 0→1 de v entre a et b. */
export const range = (a, b, v) => clamp((v - a) / (b - a));
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

/** Différence d'angles en degrés, ramenée dans [-180, 180]. */
export const angleDiff = (a, b) => ((((a - b) % 360) + 540) % 360) - 180;

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isMobile = () => matchMedia('(max-width: 767px)').matches;
export const isFinePointer = () => matchMedia('(hover: hover) and (pointer: fine)').matches;

/** Échappe une chaîne pour l'injecter dans du HTML. */
export const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/**
 * Appelle cb une seule fois quand el entre dans l'écran (bas de l'écran − offset).
 * IntersectionObserver plutôt que ScrollTrigger pour les apparitions ponctuelles :
 * aucun recalcul de mise en page au redimensionnement, donc moins de travail.
 */
export function onVisible(el, cb, offset = '12%') {
  if (!el) return;
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) { io.disconnect(); cb(); }
  }, { rootMargin: `0px 0px -${offset} 0px` });
  io.observe(el);
}

/**
 * Apparition en CSS (classe .reveal → .is-in), décalée de `step` ms entre éléments.
 * Aucun style lu en JS : le navigateur gère tout en transition (opacity / transform).
 */
export function reveal(trigger, items, { step = 100, offset = '12%' } = {}) {
  const list = [...items];
  list.forEach((el, i) => { el.classList.add('reveal'); el.style.setProperty('--d', i * step); });
  onVisible(trigger, () => list.forEach((el) => el.classList.add('is-in')), offset);
}
