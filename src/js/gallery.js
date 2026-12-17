/**
 * Section 3 : Galerie en 3 albums (données : src/data/albums.json, photos générées par
 * « npm run optimize-images »).
 *
 * Vue « galerie » : 3 cartes d'album (couverture 4:5, titre, nombre de photos calculé,
 * « Voir l'album »). Au survol, les photos suivantes s'écartent en éventail derrière la
 * couverture (seulement s'il y en a).
 *
 * Vue « album » : ouverte dans la page, sans rechargement. La couverture cliquée
 * s'agrandit en en-tête (View Transitions API ; fondu sinon).
 *  - grille CSS de cellules 4:5 : 3 colonnes (≥ 1024 px), 2 (600–1023 px), 1 (< 600 px),
 *    dans l'ordre de lecture ; dernière rangée incomplète centrée ;
 *  - album d'une seule photo : mise en page « photo unique » (grande, format d'origine,
 *    légende), automatiquement ;
 *  - aperçu flou + couleur dominante pendant le chargement, chargement différé, fondu ;
 *  - lightbox au clic ; liens vers les deux autres albums.
 *
 * L'album ouvert est noté dans l'adresse (#album-mariage, #album-collation,
 * #album-shooting) : le bouton retour du navigateur ramène à la galerie. Échap
 * (lightbox fermée) et « ← Retour à la galerie » aussi, à la position de la galerie.
 */
import { ScrollTrigger, getLenis } from './smooth.js';
import { openLightbox } from './lightbox.js';
import { esc, reveal } from './utils.js';
import data from '../data/albums.json';
import { t, loc } from './i18n.js';

// données dans la langue de la page (champs « …En » en anglais)
const ALBUMS = data.albums.map((a) => ({
  ...a,
  titre: loc(a, 'titre'),
  evenements: loc(a, 'evenements'),
  noteUnique: loc(a, 'noteUnique'),
  photos: a.photos.map((p) => ({ ...p, alt: loc(p, 'alt'), legende: loc(p, 'legende') })),
}));
const PLACEHOLDERS = 6;            // emplacements affichés tant qu'un album est vide
const CAMERA = '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="5" y="13" width="38" height="27" rx="5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M17 13l3-5h8l3 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="24" cy="26.5" r="8" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="36" cy="19" r="1.4" fill="currentColor"/></svg>';
/* tailles affichées, pour que le navigateur choisisse la bonne version (480 / 1200 / 2400) */
const SIZES_GRID = '(min-width: 1024px) min(33vw, 420px), (min-width: 600px) 50vw, 100vw';
const SIZES_CARD = '(min-width: 700px) min(33vw, 420px), 100vw';

const countLabel = (a) => {
  const n = a.photos.length;
  return n ? t(n > 1 ? 'gallery.photos.many' : 'gallery.photos.one', { n }) : t('gallery.empty');
};
const coverOf = (a) => a.photos.find((p) => p.cle === a.couverture) || a.photos[0] || null;
const placeholder = (label = t('gallery.empty')) => `<span class="ph-tile">${CAMERA}<span>${label}</span></span>`;

/** Fond de prévisualisation : mini-image floutée + couleur dominante, effacé au chargement. */
const preview = (p) => (p?.apercu ? ` style="--apercu:url('${p.apercu}');--couleur:${esc(p.couleur || '#151817')}"` : '');

/** Image d'une photo de l'album (ou emplacement neutre s'il n'y en a pas encore). */
function img(p, { alt = p?.alt, focus = p?.pointFocal, sizes = SIZES_GRID, lazy = true, cls = '' } = {}) {
  if (!p) return placeholder();
  return `<img class="${cls}" src="${esc(p.src)}" ${p.srcset ? `srcset="${esc(p.srcset)}" sizes="${sizes}"` : ''}
    width="${p.width || ''}" height="${p.height || ''}" alt="${esc(alt || '')}"
    style="object-position:${esc(focus || '50% 50%')}" ${lazy ? 'loading="lazy"' : ''} decoding="async">`;
}

function albumCard(a) {
  const cover = coverOf(a);
  // éventail : seulement avec de vraies photos derrière la couverture
  const behind = a.photos.filter((p) => p !== cover).slice(0, 2);
  const fan = behind.map((p, i) => `<span class="album-fan album-fan--${i + 1}" aria-hidden="true">${img(p, { alt: '', sizes: SIZES_CARD })}</span>`).join('');
  return `
    <li class="album-item">
      <a class="album-card${behind.length ? '' : ' no-fan'}" href="#album-${a.id}" data-album="${a.id}" aria-label="${esc(t('gallery.openAria', { titre: a.titre, n: countLabel(a) }))}">
        <span class="album-stack">
          ${fan}
          <span class="album-cover is-preview" data-cover="${a.id}"${preview(cover)}>${img(cover, { alt: t('gallery.cover', { titre: a.titre }), focus: a.pointFocalCouverture, sizes: SIZES_CARD, cls: 'album-cover-img' })}</span>
        </span>
        <span class="album-info">
          <span class="album-title">${esc(a.titre)}</span>
          <span class="album-count">${countLabel(a)}</span>
          <span class="album-cta">${t('gallery.open')}</span>
        </span>
      </a>
    </li>`;
}

function photosOf(a) {
  if (a.photos.length) return a.photos;
  // album encore vide : emplacements neutres, clairement signalés
  return Array.from({ length: PLACEHOLDERS }, (_, i) => ({
    src: `albums/a-venir-${i % 3 === 0 ? 'paysage' : 'portrait'}.svg`,
    alt: t('gallery.placeholder', { i: i + 1, n: PLACEHOLDERS }),
    placeholder: true,
  }));
}

function albumBody(a) {
  const list = photosOf(a);
  if (a.photos.length === 1) {
    // photo unique : en grand, au format d'origine, avec sa légende
    const p = a.photos[0];
    return `
      <figure class="album-single" style="--ratio:${(p.width / p.height).toFixed(3)}">
        <button type="button" class="album-photo album-single-photo is-preview" data-index="0" data-cover="${a.id}" aria-label="${esc(t('gallery.enlarge', { alt: p.alt }))}"
          style="aspect-ratio:${p.width} / ${p.height};--apercu:url('${p.apercu || ''}');--couleur:${esc(p.couleur || '#151817')}">
          ${img(p, { sizes: '(min-width: 800px) 720px, 92vw', lazy: false })}
        </button>
        ${p.legende ? `<figcaption class="album-single-caption">${esc(p.legende)}</figcaption>` : ''}
        ${a.noteUnique ? `<p class="album-single-note">${esc(a.noteUnique)}</p>` : ''}
      </figure>`;
  }
  return `
    <ul class="album-grid${a.photos.length ? '' : ' is-empty'}">
      ${list.map((p, i) => `
        <li class="album-shot">
          <button type="button" class="album-photo is-preview" data-index="${i}" aria-label="${esc(t('gallery.enlarge', { alt: p.alt }))}"${preview(p)}>
            ${p.placeholder ? placeholder() : img(p)}
          </button>
        </li>`).join('')}
    </ul>`;
}

function albumView(a) {
  const cover = coverOf(a);
  const others = ALBUMS.filter((o) => o.id !== a.id);
  return `
    <div class="album-view${a.photos.length === 1 ? ' is-single' : ''}" data-view="${a.id}">
      <div class="album-top">
        <button type="button" class="nav-btn album-back"><span aria-hidden="true">←</span>&nbsp;${t('gallery.back')}</button>
      </div>
      <header class="album-head">
        ${a.photos.length === 1 ? '' /* photo unique : c'est elle, en grand, qui tient lieu de couverture */
          : `<div class="album-head-cover is-preview" data-cover="${a.id}"${preview(cover)}>${img(cover, { alt: t('gallery.cover', { titre: a.titre }), focus: a.pointFocalCouverture, sizes: '(min-width: 700px) 55vw, 100vw', lazy: false })}</div>`}
        <div class="album-head-text">
          <h3 id="album-title" tabindex="-1">${esc(a.titre)}</h3>
          <p class="album-head-count">${countLabel(a)}</p>
          ${a.evenements?.length ? `<p class="album-head-events">${a.evenements.map(esc).join(', ')}</p>` : ''}
        </div>
      </header>
      ${albumBody(a)}
      <nav class="album-others" aria-label="${t('gallery.others')}">
        <p class="album-others-title">${t('gallery.continue')}</p>
        <ul>${others.map((o) => `
          <li><a class="album-other" href="#album-${o.id}" data-album="${o.id}">
            <span class="album-other-cover is-preview"${preview(coverOf(o))}>${img(coverOf(o), { alt: '', focus: o.pointFocalCouverture, sizes: '76px' })}</span>
            <span class="album-other-text"><span class="album-title">${esc(o.titre)}</span><span class="album-count">${countLabel(o)}</span></span>
          </a></li>`).join('')}
        </ul>
      </nav>
    </div>`;
}

/** Retire l'aperçu flou et fait apparaître chaque image une fois chargée. */
function whenLoaded(root) {
  root.querySelectorAll('.is-preview img').forEach((im) => {
    const box = im.closest('.is-preview');
    const done = () => { box.classList.add('is-loaded'); box.closest('.album-shot')?.classList.add('is-loaded'); };
    if (im.complete && im.naturalWidth) done();
    else { im.addEventListener('load', done, { once: true }); im.addEventListener('error', done, { once: true }); }
  });
  root.querySelectorAll('.album-shot').forEach((li) => { if (!li.querySelector('img')) li.classList.add('is-loaded'); });
}

export function initGallery({ reduced }) {
  const section = document.querySelector('#galerie');
  const body = section.querySelector('.gallery-body');
  const head = section.querySelector('.section-head');
  let current = null;   // album ouvert (id) ou null

  /* Couvertures : chargement prioritaire seulement quand la galerie approche de l'écran */
  let near = false;
  const boostCovers = () => {
    if (!near) return;
    body.querySelectorAll('.album-cover-img').forEach((im) => { im.fetchPriority = 'high'; im.loading = 'eager'; });
  };
  new IntersectionObserver(([e]) => { if (e.isIntersecting) { near = true; boostCovers(); } }, { rootMargin: '60% 0px' }).observe(section);

  const renderGallery = () => {
    body.innerHTML = `<ul class="albums">${ALBUMS.map(albumCard).join('')}</ul>`;
    head.hidden = false;
    boostCovers();
    whenLoaded(body);
  };
  const renderAlbum = (a) => {
    body.innerHTML = albumView(a);
    head.hidden = true;
    whenLoaded(body);
  };

  /** Change de vue ; la couverture garde le même nom de transition pour « s'agrandir ». */
  function swap(update, coverId) {
    const name = (el) => { if (el) el.style.viewTransitionName = 'album-cover'; };
    const clear = () => body.querySelectorAll('[data-cover]').forEach((el) => { el.style.viewTransitionName = ''; });
    const scrollToGallery = () => {
      const lenis = getLenis();
      const y = section.getBoundingClientRect().top + scrollY - 70;
      if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y);
    };
    const after = () => { clear(); ScrollTrigger.refresh(); };
    if (reduced || !document.startViewTransition) {
      // repli : fondu simple
      body.classList.add('is-fading');
      return new Promise((resolve) => setTimeout(() => {
        update(); scrollToGallery();
        requestAnimationFrame(() => body.classList.remove('is-fading'));
        after(); resolve();
      }, reduced ? 0 : 180));
    }
    clear();
    name(body.querySelector(`[data-cover="${coverId}"]`));
    const t = document.startViewTransition(() => {
      update();
      clear();
      name(body.querySelector(`[data-cover="${coverId}"]`));
      scrollToGallery();
    });
    // une transition interrompue (rotation, redimensionnement) n'est pas une erreur : la vue est à jour
    t.ready.catch(() => {});
    t.updateCallbackDone.catch(() => {});
    return t.finished.then(after, after);
  }

  function open(id, { instant = false } = {}) {
    const a = ALBUMS.find((x) => x.id === id);
    if (!a || current === id) return;
    current = id;
    const update = () => renderAlbum(a);
    const focus = () => body.querySelector('#album-title')?.focus({ preventScroll: true });
    if (instant) { update(); focus(); return; }
    swap(update, id).then(focus);
  }

  function close({ instant = false } = {}) {
    if (!current) return;
    const id = current;
    current = null;
    if (instant) { renderGallery(); return; }
    swap(renderGallery, id).then(() => body.querySelector(`[data-album="${id}"]`)?.focus({ preventScroll: true }));
  }

  /** L'adresse décide de la vue (#album-xxx = album ouvert). */
  const route = (opts) => {
    const m = location.hash.match(/^#album-([\w-]+)$/);
    if (m && ALBUMS.some((a) => a.id === m[1])) open(m[1], opts);
    else close(opts);
  };

  const back = () => {
    if (history.state?.album) history.back();          // ouvert depuis la galerie : on dépile
    else { history.replaceState(null, '', location.pathname + location.search); route(); }
  };

  body.addEventListener('click', (e) => {
    const link = e.target.closest('a[data-album]');
    if (link && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      const hash = `#album-${link.dataset.album}`;
      // d'un album à l'autre : on remplace, pour que « retour » ramène toujours à la galerie
      if (current) history.replaceState(history.state, '', hash);
      else history.pushState({ album: link.dataset.album }, '', hash);
      route();
      return;
    }
    if (e.target.closest('.album-back')) { back(); return; }
    const photo = e.target.closest('.album-photo');
    if (photo && current) {
      const a = ALBUMS.find((x) => x.id === current);
      openLightbox(photosOf(a), Number(photo.dataset.index), a.titre, photo);
    }
  });
  addEventListener('popstate', () => route());
  addEventListener('hashchange', () => route());
  // Échap (lightbox et menu fermés) : retour à la galerie
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !current) return;
    if (document.querySelector('.lightbox[open]') || document.documentElement.classList.contains('menu-open')) return;
    back();
  });

  renderGallery();
  if (location.hash) route({ instant: true });
  if (!reduced) reveal(body, body.querySelectorAll('.album-item'), { step: 120, offset: '15%' });
}
