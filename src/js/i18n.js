/**
 * Français / anglais.
 *
 * La langue vient de l'adresse : « ?lang=en » pour l'anglais, rien (ou « ?lang=fr ») pour le
 * français. Chaque version a donc son propre lien (partageable, indexable avec hreflang) et
 * rien n'est enregistré dans le navigateur.
 *
 * - Le HTML est la source française. Un élément traduit porte data-i18n="clé" (contenu) et/ou
 *   data-i18n-attr="attribut:clé;attribut:clé" ; en anglais, ces textes viennent de
 *   src/data/i18n.json (dictionnaire du site, contenu de confiance).
 * - Le JavaScript utilise t('clé', { variables }).
 * - Les données (albums, témoignages, roue de l'accueil) utilisent loc(objet, 'champ'),
 *   qui lit « champEn » en anglais.
 */
import dict from '../data/i18n.json';

const param = new URLSearchParams(location.search).get('lang');
export const lang = param === 'en' ? 'en' : 'fr';

/** Texte traduit ; {nom} est remplacé par vars.nom. */
export function t(key, vars) {
  let s = dict[lang]?.[key] ?? dict.fr[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
  return s;
}

/** Champ d'une donnée dans la langue courante (« titreEn » en anglais, sinon « titre »). */
export const loc = (obj, field) => (lang === 'en' && obj?.[`${field}En`]) || obj?.[field];

/** Adresse d'une page du site dans une langue donnée (le fragment #… est conservé). */
export function hrefFor(target, l = lang) {
  const url = new URL(target, location.href);
  if (l === 'en') url.searchParams.set('lang', 'en');
  else url.searchParams.delete('lang');
  return url.protocol === 'file:' ? url.href : url.pathname + url.search + url.hash;
}

/** Traduit la page (à appeler avant de construire les sections). */
export function applyI18n() {
  document.documentElement.lang = lang;
  if (lang === 'en') {
    const en = dict.en;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const v = en[el.dataset.i18n];
      if (v != null) el.innerHTML = v;
    });
    document.querySelectorAll('[data-i18n-attr]').forEach((el) => {
      el.dataset.i18nAttr.split(';').forEach((pair) => {
        const [attr, key] = pair.split(':');
        if (en[key] != null) el.setAttribute(attr, en[key]);
      });
    });
    if (en[document.documentElement.dataset.titleKey]) document.title = en[document.documentElement.dataset.titleKey];
  }
  // les liens vers les autres pages du site gardent la langue
  document.querySelectorAll('a[href$=".html"], a[href*=".html#"]').forEach((a) => {
    a.setAttribute('href', hrefFor(a.getAttribute('href')));
  });
  updateSwitch();
  // l'ancre change (album ouvert, section) : le sélecteur suit
  addEventListener('hashchange', updateSwitch);
  addEventListener('popstate', updateSwitch);
}

/** Sélecteur FR / EN : même page, même ancre (album ouvert compris), autre langue. */
function updateSwitch() {
  document.querySelectorAll('.lang-switch a[data-lang]').forEach((a) => {
    a.href = hrefFor(location.pathname.split('/').pop() + location.hash, a.dataset.lang);
    if (a.dataset.lang === lang) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });
}
