/**
 * Logo Grace Kiwa : construit les SVG à partir des tracés de la maquette.
 * - symbole : bague d'objectif + monogramme « gk » + point émeraude
 * - mot : « GRACE KIWA » (Italiana) + « Photography » (Jost Light)
 */
import { GK_PATH, NAME_PATH, PHOTO_PATH } from './logo-paths.js';

const INK = '#f2f0ea';
const EM = '#3fb27f';

/**
 * Symbole complet. Avec `animated`, on inclut le masque de balayage et
 * l'impulsion utilisés par l'intro ; sinon on obtient la version statique.
 * @param {string} prefix  préfixe d'identifiants (plusieurs logos par page)
 */
export function symbolMarkup({ animated = false, prefix = 'lg' } = {}) {
  const ring = animated
    ? `<circle id="${prefix}-ring" cx="0" cy="-25" r="170" fill="none" stroke="${INK}" stroke-opacity=".38" stroke-width="1.6" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" transform="rotate(135 0 -25)"/>`
    : `<circle cx="0" cy="-25" r="170" fill="none" stroke="${INK}" stroke-opacity=".38" stroke-width="1.6"/>`;
  const defs = animated
    ? `<defs>
        <linearGradient id="${prefix}-wg" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#fff"/><stop offset=".62" stop-color="#fff"/><stop offset=".78" stop-color="#000"/><stop offset="1" stop-color="#000"/></linearGradient>
        <mask id="${prefix}-wipe" maskUnits="userSpaceOnUse" x="-400" y="-300" width="800" height="600"><rect id="${prefix}-wr" x="-500" y="-300" width="1300" height="600" fill="url(#${prefix}-wg)" transform="rotate(-18)"/></mask>
      </defs>`
    : '';
  const gk = `<path id="${prefix}-gk" transform="translate(-85 0)" fill="${INK}" d="${GK_PATH}"/>`;
  return `${defs}<g>
    ${ring}
    ${animated ? `<g mask="url(#${prefix}-wipe)">${gk}</g>` : gk}
    <g id="${prefix}-orbit" ${animated ? '' : 'transform="rotate(135 0 -25)"'}><circle id="${prefix}-dot" cx="0" cy="-195" r="7.5" fill="${EM}"/></g>
    ${animated ? `<circle id="${prefix}-pulse" cx="120.2" cy="95.2" r="7.5" fill="none" stroke="${EM}" stroke-width="1.2" opacity="0"/>` : ''}
  </g>`;
}

/** Mot-symbole compact (en-tête, pied de page) : viewBox -138 -31 276 68 */
export function wordMarkup() {
  // Un fin contour (0,45 px, indépendant de l'échelle) garde les déliés d'Italiana
  // visibles quand le logo est affiché en petit.
  return `<path transform="translate(-135.46 0)" fill="${INK}" stroke="${INK}" stroke-width=".45" vector-effect="non-scaling-stroke" d="${NAME_PATH}"/>
    <path fill="${INK}" fill-opacity=".72" stroke="${INK}" stroke-opacity=".5" stroke-width=".3" vector-effect="non-scaling-stroke" d="${PHOTO_PATH}"/>`;
}

/** Mot-symbole de l'intro, éléments séparés pour l'animation : viewBox -200 -58 400 100 */
export function introWordMarkup() {
  return `<g id="nm"><path transform="translate(-135.46 0)" fill="${INK}" d="${NAME_PATH}"/></g>
    <g id="ph"><path fill="${INK}" fill-opacity=".72" d="${PHOTO_PATH}"/></g>`;
}

/** Injecte les logos statiques (en-tête, pied de page, centre de l'orbite). */
export function mountStaticLogos() {
  const set = (sel, html) => { const el = document.querySelector(sel); if (el) el.innerHTML = html; };
  set('#mini', symbolMarkup({ prefix: 'hd' }));
  set('#brand-word', wordMarkup());
  set('#footer-mark', symbolMarkup({ prefix: 'ft' }));
  set('#footer-word', wordMarkup());
  set('#orbit-mark', symbolMarkup({ prefix: 'ob' }));
  set('#panel-mark', symbolMarkup({ prefix: 'pn' }));
  set('#panel-word', wordMarkup());
}
