/**
 * Défilement doux (Lenis) synchronisé avec GSAP ScrollTrigger.
 * Lenis est désactivé si l'utilisateur demande moins d'animations.
 */
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

let lenis = null;

export function initSmoothScroll({ reduced }) {
  if (!reduced) {
    lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  // Liens d'ancre internes : défilement doux, puis focus sur la cible (accessibilité)
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    const target = id === '#' ? document.body : document.querySelector(id);
    if (!target) return;
    e.preventDefault();
    const focus = () => {
      if (target === document.body) return;
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    };
    // « Accueil » (et le logo) : tout en haut, position de départ de l'appareil photo
    const top = id === '#accueil';
    if (lenis) lenis.scrollTo(top ? 0 : target, { offset: 0, duration: top ? 1.8 : 1.4, onComplete: focus });
    else {
      if (top) window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
      else target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
      focus();
    }
    history.replaceState(null, '', id);
  });

  return lenis;
}

/**
 * En-tête : se cache quand on descend dans le contenu, revient quand on remonte.
 * À appeler après la création de l'épinglage de l'accueil (ordre des ScrollTrigger).
 */
export function initHeaderAutoHide() {
  const header = document.querySelector('.site-header');
  ScrollTrigger.create({
    trigger: '#a-propos',
    start: 'top 70%',
    end: 'max',
    onUpdate: (self) => header.classList.toggle('is-hidden',
      self.direction === 1 && self.isActive && !header.querySelector('.site-nav.is-open')),
    onLeaveBack: () => header.classList.remove('is-hidden'),
  });
  header.addEventListener('focusin', () => header.classList.remove('is-hidden'));
}

export const getLenis = () => lenis;
export { gsap, ScrollTrigger };
