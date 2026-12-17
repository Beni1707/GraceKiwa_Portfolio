/**
 * Menu principal :
 * - ScrollSpy : le bouton de la section visible passe en émeraude plein (aria-current) ;
 * - « Accueil » remonte tout en haut (l'appareil reprend sa pose de départ) ;
 * - sous 1024 px : bouton hamburger et panneau en demi-page qui glisse depuis la droite
 *   (dialogue modal : focus piégé, Échap, fond assombri, glissement vers la droite,
 *   défilement de la page bloqué).
 * À appeler après la création de l'épinglage de l'accueil (ordre des ScrollTrigger).
 */
import { ScrollTrigger, getLenis } from './smooth.js';
import { ICONS } from './contact.js';
import contact from '../data/contact.json';

const SECTIONS = ['a-propos', 'galerie', 'temoignages', 'contact'];

export function initNav() {
  const header = document.querySelector('.site-header');
  const nav = header.querySelector('.site-nav');
  const toggle = header.querySelector('.nav-toggle');
  const panel = document.getElementById('menu-panel');
  const backdrop = document.querySelector('.menu-backdrop');

  /* Panneau : mêmes liens que le menu, puis les icônes de contact */
  panel.querySelector('.menu-links').innerHTML = [...nav.querySelectorAll('.nav-btn')]
    .map((a, i) => `<li style="--n:${i}">${a.outerHTML}</li>`).join('');
  const social = [
    { key: 'email', label: 'E-mail', href: contact.email && `mailto:${contact.email}` },
    { key: 'phone', label: 'Téléphone', href: contact.phone && `tel:${contact.phone.replace(/[^\d+]/g, '')}` },
    { key: 'linkedin', label: 'LinkedIn', href: contact.linkedin, external: true },
    { key: 'instagram', label: 'Instagram', href: contact.instagram, external: true },
  ];
  panel.querySelector('.menu-social').innerHTML = social.map((s) => s.href
    ? `<li><a class="menu-icon" href="${s.href}" aria-label="${s.label}"${s.external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${ICONS[s.key]}</a></li>`
    : `<li><span class="menu-icon is-disabled" role="img" aria-label="${s.label} : à fournir">${ICONS[s.key]}</span></li>`).join('');

  const links = [...document.querySelectorAll('[data-spy]')];

  /* ScrollSpy */
  let current = '';
  const setActive = (id) => {
    if (id === current) return;
    current = id;
    links.forEach((a) => {
      const on = a.dataset.spy === id;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  };
  setActive('accueil');
  SECTIONS.forEach((id, i) => {
    const el = document.getElementById(id);
    if (!el) return;
    ScrollTrigger.create({
      trigger: el,
      start: 'top 55%',
      end: 'bottom 55%',
      onToggle: (self) => { if (self.isActive) setActive(id); },
      onLeaveBack: () => setActive(i === 0 ? 'accueil' : SECTIONS[i - 1]),
    });
  });
  ScrollTrigger.create({
    trigger: '.cta-band',
    start: 'top 55%',
    end: 'max',
    onToggle: (self) => { if (self.isActive) setActive('contact'); },
  });

  /* Panneau */
  let open = false;
  let closeTimer = 0;
  const focusables = () => [...panel.querySelectorAll('a[href], button:not([disabled])')];

  function setOpen(next, { restoreFocus = true } = {}) {
    if (next === open) return;
    open = next;
    const lenis = getLenis();
    clearTimeout(closeTimer);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
    document.documentElement.classList.toggle('menu-open', open);
    if (open) {
      panel.hidden = false;
      backdrop.hidden = false;
      header.classList.remove('is-hidden');
      requestAnimationFrame(() => requestAnimationFrame(() => panel.classList.add('is-open')));
      backdrop.classList.add('is-open');
      lenis?.stop();
      // le reste de la page est inerte : le focus reste dans le panneau
      document.querySelectorAll('main, footer, .skip-link').forEach((el) => { el.inert = true; });
      setTimeout(() => focusables()[0]?.focus({ preventScroll: true }), 60);
    } else {
      panel.classList.remove('is-open');
      backdrop.classList.remove('is-open');
      panel.style.transform = '';
      lenis?.start();
      document.querySelectorAll('main, footer, .skip-link').forEach((el) => { el.inert = false; });
      closeTimer = setTimeout(() => { panel.hidden = true; backdrop.hidden = true; }, 460);
      if (restoreFocus) toggle.focus({ preventScroll: true });
    }
  }

  toggle.addEventListener('click', () => setOpen(!open));
  backdrop.addEventListener('click', () => setOpen(false));
  // toucher un lien : on ferme, puis smooth.js fait défiler jusqu'à la section
  panel.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (a && a.getAttribute('href')?.startsWith('#')) setOpen(false, { restoreFocus: false });
  }, true);

  document.addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.key === 'Escape') { e.preventDefault(); setOpen(false); return; }
    if (e.key !== 'Tab') return;
    // piège à focus : le bouton hamburger + le contenu du panneau
    const list = [toggle, ...focusables()];
    const i = list.indexOf(document.activeElement);
    const next = e.shiftKey ? (i <= 0 ? list.length - 1 : i - 1) : (i === list.length - 1 ? 0 : i + 1);
    e.preventDefault();
    list[next].focus();
  });

  /* Glisser le panneau vers la droite pour le fermer */
  let sx = 0, sy = 0, dx = 0, dragging = false;
  panel.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    sx = e.clientX; sy = e.clientY; dx = 0; dragging = true;
  });
  panel.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    dx = e.clientX - sx;
    if (Math.abs(e.clientY - sy) > Math.abs(dx) && dx < 12) { dragging = false; return; }
    if (dx > 0) { panel.style.transition = 'none'; panel.style.transform = `translate3d(${dx}px,0,0)`; }
  });
  const end = () => {
    if (!dragging) return;
    dragging = false;
    panel.style.transition = '';
    if (dx > Math.min(110, panel.offsetWidth * 0.3)) setOpen(false);
    else panel.style.transform = '';
  };
  panel.addEventListener('pointerup', end);
  panel.addEventListener('pointercancel', end);

  // en passant au-dessus de 1024 px (rotation, pliable), le panneau n'a plus lieu d'être
  matchMedia('(min-width: 1024px)').addEventListener('change', (e) => { if (e.matches) setOpen(false, { restoreFocus: false }); });
}
