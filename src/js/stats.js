/**
 * Section 2 : À propos en chiffres.
 * - compteurs 0 → cible, easeOutExpo sur 2 s, déclenchés une seule fois
 * - apparition douce des cartes
 * - orbite « Stack maîtrisée » (rotation continue, ralentit au survol)
 */
import { gsap } from './smooth.js';
import { easeOutExpo, onVisible, reveal } from './utils.js';
import { siHtml5, siCss } from 'simple-icons';

/*
 * Logos : Simple Icons ne distribue pas Photoshop, Lightroom ni Word
 * (retirés à la demande d'Adobe et de Microsoft). On affiche une pastille
 * neutre avec l'abréviation.
 * TODO : remplacer par les SVG officiels issus des kits presse Adobe / Microsoft
 * si Grace le souhaite (respecter leurs conditions d'usage).
 */
const tile = (letters) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="3.5" width="19" height="17" rx="4.5" fill="none" stroke="currentColor" stroke-width="1.4"/><text x="12" y="15.6" text-anchor="middle" font-family="Plus Jakarta Sans, system-ui, sans-serif" font-size="8" font-weight="700" fill="currentColor">${letters}</text></svg>`;
const simple = (icon) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${icon.path}"/></svg>`;

const STACK = [
  { name: 'Photoshop', svg: tile('Ps'), color: '#31A8FF' },
  { name: 'Lightroom', svg: tile('Lr'), color: '#74C0FF' },
  { name: 'Word', svg: tile('W'), color: '#2B7CD3' },
  { name: 'HTML', svg: simple(siHtml5), color: `#${siHtml5.hex}` },
  { name: 'CSS', svg: simple(siCss), color: '#8A63D2' },
];

export function initStats({ reduced }) {
  const section = document.querySelector('#a-propos');

  /* Compteurs */
  section.querySelectorAll('.counter').forEach((el) => {
    const target = Number(el.dataset.target);
    if (reduced) { el.textContent = target; return; }
    el.textContent = '0';
    // une seule fois, quand la carte est visible ; easeOutExpo sur 2 s
    onVisible(el.closest('.card'), () => {
      const obj = { v: 0 };
      gsap.to(obj, {
        v: 1,
        duration: 2,
        ease: 'none',
        onUpdate: () => { el.textContent = Math.round(easeOutExpo(obj.v) * target); },
      });
    }, '15%');
  });

  /* Apparition des cartes */
  if (!reduced) {
    reveal(section.querySelector('.about-grid'), section.querySelectorAll('.card'), { step: 120, offset: '20%' });
  }

  initOrbit(section.querySelector('[data-orbit]'), { reduced });
}

function initOrbit(root, { reduced }) {
  const ul = root.querySelector('.orbit-items');
  ul.innerHTML = STACK.map((s) => `
    <li class="orbit-item" style="--brand:${s.color}" tabindex="0">
      ${s.svg}<span class="orbit-label">${s.name}</span>
    </li>`).join('');
  const items = [...ul.children];
  const n = items.length;

  let angle = 0;           // degrés
  let speed = 1;           // vitesse courante (lissée)
  let targetSpeed = 1;
  const BASE = 14;         // degrés par seconde
  let radius = 0;

  const measure = () => { radius = root.clientWidth / 2 - items[0].offsetWidth / 2 - 2; };
  const place = () => {
    items.forEach((el, i) => {
      const a = ((angle + (360 / n) * i) * Math.PI) / 180;
      el.style.transform = `translate(-50%,-50%) translate3d(${(Math.cos(a) * radius).toFixed(2)}px,${(Math.sin(a) * radius).toFixed(2)}px,0)`;
    });
  };
  requestAnimationFrame(() => { measure(); place(); });
  new ResizeObserver(() => { measure(); place(); }).observe(root);
  if (reduced) return;

  const slow = () => { targetSpeed = 0.18; };
  const fast = () => { targetSpeed = 1; };
  root.addEventListener('pointerenter', slow);
  root.addEventListener('pointerleave', fast);
  root.addEventListener('focusin', slow);
  root.addEventListener('focusout', fast);

  // n'anime que lorsque l'orbite est visible
  let visible = false;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(root);
  gsap.ticker.add((_, dt) => {
    if (!visible) return;
    speed += (targetSpeed - speed) * Math.min(1, dt / 250);
    angle = (angle + (BASE * speed * dt) / 1000) % 360;
    place();
  });
}
