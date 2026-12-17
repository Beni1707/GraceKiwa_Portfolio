/**
 * Lightbox plein écran (élément <dialog> natif : focus piégé, Échap géré).
 * Navigation : flèches du clavier, boutons, balayage (swipe) sur mobile.
 */
import { getLenis } from './smooth.js';
import { t } from './i18n.js';

const dlg = () => document.querySelector('.lightbox');
let photos = [];
let index = 0;
let opener = null;
let ready = false;

function show(i) {
  const d = dlg();
  index = (i + photos.length) % photos.length;
  const ph = photos[index];
  const img = d.querySelector('.lightbox-img');
  img.classList.remove('is-in');
  img.src = ph.src;
  if (ph.srcset) { img.srcset = ph.srcset; img.sizes = '100vw'; } else { img.removeAttribute('srcset'); }
  img.alt = ph.alt || '';
  d.querySelector('.lightbox-caption').textContent = ph.legende || ph.alt || '';
  d.querySelector('.lightbox-count').textContent = `${index + 1} / ${photos.length}`;
  const done = () => requestAnimationFrame(() => img.classList.add('is-in'));
  img.complete ? done() : img.addEventListener('load', done, { once: true });
  // précharge la suivante
  const next = photos[(index + 1) % photos.length];
  if (next) { const pre = new Image(); pre.src = next.src; }
}

function setup() {
  if (ready) return;
  ready = true;
  const d = dlg();
  d.querySelector('.lightbox-close').addEventListener('click', () => d.close());
  d.querySelector('.lightbox-prev').addEventListener('click', () => show(index - 1));
  d.querySelector('.lightbox-next').addEventListener('click', () => show(index + 1));
  d.addEventListener('keydown', (e) => {
    if (photos.length < 2) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); show(index - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); show(index + 1); }
  });
  // clic sur le fond : fermeture
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => {
    getLenis()?.start();
    document.documentElement.classList.remove('lightbox-open');
    opener?.focus({ preventScroll: true });
  });

  // swipe
  let x0 = null, y0 = 0;
  d.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { x0 = e.clientX; y0 = e.clientY; } });
  d.addEventListener('pointerup', (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    x0 = null;
    if (photos.length > 1 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.2) show(index + (dx < 0 ? 1 : -1));
  });
  d.addEventListener('pointercancel', () => { x0 = null; });
}

export function openLightbox(list, start, title, from) {
  setup();
  photos = list;
  opener = from;
  const d = dlg();
  d.setAttribute('aria-label', t('lightbox.label', { titre: title }));
  // une seule photo : ni flèches, ni compteur
  const single = list.length < 2;
  d.classList.toggle('is-single', single);
  d.querySelectorAll('.lightbox-prev, .lightbox-next').forEach((b) => { b.hidden = single; });
  show(start);
  getLenis()?.stop();
  document.documentElement.classList.add('lightbox-open');
  d.showModal();
  d.querySelector(single ? '.lightbox-close' : '.lightbox-next').focus();
}
