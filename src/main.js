/**
 * Point d'entrée : site one-page de Grace Kiwa, photographe.
 * Un module par section ; voir src/js/.
 */
import './styles/variables.css';
import './styles/base.css';
import './styles/header.css';
import './styles/intro.css';
import './styles/hero.css';
import './styles/sections.css';
import './styles/about.css';
import './styles/gallery.css';
import './styles/testimonials.css';
import './styles/contact.css';

import { initSmoothScroll, initHeaderAutoHide } from './js/smooth.js';
import { mountStaticLogos } from './js/logo.js';
import { runIntro } from './js/intro.js';
import { initHero } from './js/hero.js';
import { initNav } from './js/nav.js';
import { initStats } from './js/stats.js';
import { initGallery } from './js/gallery.js';
import { initTestimonials } from './js/testimonials.js';
import { initContact } from './js/contact.js';
import { reducedMotion } from './js/utils.js';
import { applyI18n } from './js/i18n.js';

const reduced = reducedMotion();
document.documentElement.classList.toggle('reduced-motion', reduced);
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

// langue d'abord : les sections (et l'accueil, qui mesure ses textes) sont construites traduites
applyI18n();

const lenis = initSmoothScroll({ reduced });
mountStaticLogos();

// Les sections sont construites tout de suite (l'intro joue par-dessus)
const hero = initHero({ reduced });
initStats({ reduced });
initGallery({ reduced });
initTestimonials({ reduced });
initContact({ reduced });
initHeaderAutoHide();
initNav();

// ScrollTrigger se recalcule de lui-même à l'événement « load » (polices, images).

(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => runIntro({ reduced, lenis, onReveal: hero.revealName }));
