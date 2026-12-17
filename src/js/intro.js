/**
 * Animation d'arrivée, reprise de la maquette « Grace Kiwa intro.html » :
 * la bague se trace, le « gk » s'écrit, le point émeraude fait la mise au point,
 * le nom apparaît, puis le symbole glisse dans l'en-tête.
 *
 * Jouée une seule fois par session (sessionStorage) et jamais en mode
 * « moins d'animations ». Renvoie une promesse résolue quand la page est utilisable.
 */
import { symbolMarkup, introWordMarkup } from './logo.js';

const KEY = 'gk-intro-played';
const OUT = 'cubic-bezier(.22,1,.36,1)';
const IO = 'cubic-bezier(.76,0,.24,1)';

const $ = (s) => document.querySelector(s);

function alreadyPlayed() {
  try { return sessionStorage.getItem(KEY) === '1'; } catch { return false; }
}
function markPlayed() {
  try { sessionStorage.setItem(KEY, '1'); } catch { /* navigation privée : on ignore */ }
}

export function runIntro({ reduced, lenis, onReveal = () => {} }) {
  const intro = $('#intro');
  const root = document.documentElement;

  if (reduced || alreadyPlayed()) {
    intro.remove();
    root.classList.remove('intro-pending');
    onReveal();
    return Promise.resolve();
  }

  $('#mark').innerHTML = symbolMarkup({ animated: true, prefix: 'in' });
  $('#word').innerHTML = introWordMarkup();
  lenis?.stop();
  window.scrollTo(0, 0);

  const anims = [];
  const A = (el, kf, o) => {
    const a = el.animate(kf, { fill: 'both', easing: OUT, ...o });
    anims.push(a);
    return a;
  };

  return new Promise((resolve) => {
    let timer;
    let done = false;

    // Séquence d'arrivée (durées et courbes identiques à la maquette)
    const orbit = $('#in-orbit');
    orbit.style.transformOrigin = '0px -25px';
    orbit.style.transformBox = 'view-box';
    ['#nm', '#ph'].forEach((s) => { $(s).style.transformBox = 'fill-box'; });
    $('#nm').style.transformOrigin = 'center';

    A($('#in-ring'), [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 1500, delay: 150, easing: 'cubic-bezier(.65,0,.35,1)' });
    A($('#in-wr'), [{ transform: 'rotate(-18deg) translateX(-420px)' }, { transform: 'rotate(-18deg) translateX(640px)' }], { duration: 1900, delay: 450, easing: 'cubic-bezier(.45,.05,.25,1)' });
    A($('#in-gk'), [{ opacity: 0.2, transform: 'translate(-85px,6px)' }, { opacity: 1, transform: 'translate(-85px,0)' }], { duration: 1700, delay: 450 });
    A(orbit, [{ transform: 'rotate(-230deg)', opacity: 0 }, { opacity: 1, offset: 0.15 }, { transform: 'rotate(135deg)', opacity: 1 }], { duration: 1500, delay: 800, easing: 'cubic-bezier(.33,0,.1,1)' });
    A($('#in-dot'), [{ r: 7.5 }, { r: 10, offset: 0.4 }, { r: 7.5 }], { duration: 500, delay: 2300 });
    A($('#in-pulse'), [{ opacity: 0, r: 7.5 }, { opacity: 0.9, r: 7.5, offset: 0.02 }, { opacity: 0, r: 28 }], { duration: 900, delay: 2300 });
    A($('#nm'), [{ opacity: 0, transform: 'scaleX(1.08)', filter: 'blur(6px)' }, { opacity: 1, transform: 'scaleX(1)', filter: 'blur(0)' }], { duration: 1200, delay: 1900 });
    A($('#ph'), [{ opacity: 0, transform: 'translateX(-8px)', filter: 'blur(3px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { duration: 1000, delay: 2450 });
    timer = setTimeout(finish, 4200);

    // Sortie : le symbole glisse jusqu'au petit logo de l'en-tête
    function finish() {
      if (done) return;
      done = true;
      clearTimeout(timer);
      markPlayed();
      const m = $('#mark');
      const to = $('#mini').getBoundingClientRect();
      const fr = m.getBoundingClientRect();
      const dx = to.left + to.width / 2 - (fr.left + fr.width / 2);
      const dy = to.top + to.height / 2 - (fr.top + fr.height / 2);
      const s = to.width / fr.width;

      root.classList.remove('intro-pending');
      A(m, [{ transform: 'none' }, { transform: `translate(${dx}px,${dy}px) scale(${s})` }], { duration: 1150, easing: IO });
      A($('#word'), [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-10px)' }], { duration: 500 });
      A(intro, [{ backgroundColor: 'rgba(11,13,12,1)' }, { backgroundColor: 'rgba(11,13,12,0)' }], { duration: 900, delay: 350, easing: IO });
      A($('#skip'), [{ opacity: 1 }, { opacity: 0 }], { duration: 300 });
      A(m, [{ opacity: 1 }, { opacity: 0 }], { duration: 10, delay: 1150 });

      // Éléments de la page : animations temporaires, annulées à la fin
      // (leur état final est l'état normal, pour laisser la main à GSAP ensuite).
      const temp = (el, kf, o) => el && el.animate(kf, { fill: 'backwards', easing: OUT, ...o });
      temp($('#mini'), [{ opacity: 0 }, { opacity: 1 }], { duration: 10, delay: 1140 });
      temp($('#brand-word'), [{ opacity: 0, transform: 'translateX(-8px)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: 1000 });
      temp($('.nav-toggle'), [{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 1150 });
      temp($('.site-nav'), [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: 1150 });
      const hero = temp($('.hero-stage'), [{ opacity: 0, transform: 'translateY(40px) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 1400, delay: 700 });

      // le nom de l'accueil apparaît pendant que la scène se dévoile
      setTimeout(onReveal, 1150);

      hero.finished.then(() => {
        intro.remove();
        anims.length = 0;
        lenis?.start();
        resolve();
      });
      // la page devient utilisable avant la fin du fondu
      setTimeout(() => { intro.style.pointerEvents = 'none'; }, 600);
    }

    $('#skip').addEventListener('click', finish);
    document.addEventListener('keydown', function onKey(e) {
      if (e.key === 'Escape') { finish(); document.removeEventListener('keydown', onKey); }
    });
    $('#skip').focus({ preventScroll: true });
  });
}
