/**
 * Section 4 : Témoignages (données : src/data/testimonials.json).
 *
 * Chaque carte = une conversation recréée en HTML/CSS (message exact du client, fautes
 * comprises, heure en bas à droite) + la citation corrigée dans la typographie du site.
 * Pas de capture d'écran ni de logo de messagerie.
 *
 * Disposition : 3 colonnes en rangée décalée (ordinateur), 2 colonnes + la 3e centrée (tablette), carrousel horizontal
 * aimanté avec points de pagination (téléphone, pliable fermé). Tout est en CSS ;
 * le JS ne gère que les points.
 */
import { esc, reveal } from './utils.js';
import data from '../data/testimonials.json';
import albums from '../data/albums.json';
import { t as tr, loc, lang } from './i18n.js';

const albumTitle = (id) => loc(albums.albums.find((a) => a.id === id), 'titre');

function card(t, i) {
  const first = esc((t.nom || '').split(' ')[0]);
  const tilt = [-1.4, 1.2, -1.1][i % 3];
  const album = t.album && albumTitle(t.album);
  return `
    <li class="testi-card" style="--tilt:${tilt}deg">
      <div class="chat" role="group" aria-label="${esc(tr('testi.original', { nom: t.nom }))}" lang="fr">
        <div class="chat-bar" aria-hidden="true">
          <span class="chat-avatar">${esc(t.initiales || first.slice(0, 1))}</span>
          <span class="chat-name">${first}</span>
        </div>
        <div class="chat-body">
          <p class="chat-bubble"><span class="chat-text">${esc(t.messageOriginal)}</span>${t.heure ? `<time class="chat-time">${esc(t.heure)}</time>` : ''}</p>
        </div>
      </div>
      <blockquote class="testi-quote"><p>${esc(loc(t, 'citation'))}</p>${lang === 'en' && t.citationEn ? `<p class="testi-translated">${tr('testi.translated')}</p>` : ''}</blockquote>
      <p class="testi-who"><span class="testi-name">${esc(t.nom)}</span><span class="testi-event">${esc(loc(t, 'evenement'))}</span></p>
      <p class="testi-foot">
        <span class="testi-source">${tr('testi.source')}</span>
        ${album ? `<a class="testi-album" href="#album-${esc(t.album)}" aria-label="${esc(tr('testi.albumAria', { titre: album }))}">${tr('testi.album')} <span aria-hidden="true">→</span></a>` : ''}
      </p>
    </li>`;
}

export function initTestimonials({ reduced }) {
  const root = document.querySelector('.testi-wall');
  const track = root.querySelector('.testi-track');
  const dots = root.querySelector('.testi-dots');
  const items = data.items || [];

  track.innerHTML = items.map(card).join('');
  dots.innerHTML = items.map((t, i) => `<button type="button" class="dot" aria-label="${esc(tr('testi.dot', { i: i + 1, nom: t.nom }))}"></button>`).join('');

  const slides = [...track.children];
  const dotBtns = [...dots.children];
  // points de pagination : utiles seulement quand la liste défile horizontalement
  const go = (i) => {
    const el = slides[Math.max(0, Math.min(slides.length - 1, i))];
    track.scrollTo({ left: el.offsetLeft - track.offsetLeft - (track.clientWidth - el.offsetWidth) / 2, behavior: reduced ? 'auto' : 'smooth' });
  };
  const sync = () => {
    const mid = track.scrollLeft + track.clientWidth / 2;
    let best = 0, dist = Infinity;
    slides.forEach((s, i) => {
      const d = Math.abs(s.offsetLeft - track.offsetLeft + s.offsetWidth / 2 - mid);
      if (d < dist) { dist = d; best = i; }
    });
    dotBtns.forEach((d, i) => d.setAttribute('aria-current', i === best ? 'true' : 'false'));
  };
  dotBtns.forEach((d, i) => d.addEventListener('click', () => go(i)));
  let raf = 0;
  track.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(sync); }, { passive: true });
  requestAnimationFrame(sync);

  // les cartes apparaissent l'une après l'autre
  if (!reduced) reveal(root, slides, { step: 140, offset: '15%' });
}
