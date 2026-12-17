/**
 * Page de réservation (reserver.html).
 * - Liste « Type d'événement » ; champ « Précisez » animé si « Autre ».
 * - Règle de contact : e-mail OU WhatsApp (au moins l'un des deux).
 * - Erreurs sous chaque champ, en temps réel après la première tentative d'envoi.
 * - Envoi POST en JSON vers window.GK_CONFIG.FORM_ENDPOINT (public/config.js) ;
 *   si l'adresse est vide, rien n'est envoyé ni enregistré, et la confirmation s'affiche.
 */
import './styles/variables.css';
import './styles/base.css';
import './styles/header.css';
import './styles/booking.css';
import { mountStaticLogos } from './js/logo.js';
import { applyI18n, t, lang } from './js/i18n.js';
import { EVENT_TYPES, OTHER, validate, normalizePhone } from './js/booking-rules.js';

/*
 * Confidentialité : aucune donnée du formulaire n'est écrite dans le navigateur
 * (ni localStorage, ni sessionStorage, ni IndexedDB, ni cookie) ni dans la console.
 * Après la confirmation, le formulaire est vidé et les variables effacées.
 */

applyI18n();
mountStaticLogos();
document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });

const config = window.GK_CONFIG || {};
const form = document.querySelector('.booking-form');
const done = document.querySelector('.booking-done');
const select = form.querySelector('#f-type');
const otherWrap = form.querySelector('#other-wrap');
const otherInput = form.querySelector('#f-autre');
const submit = form.querySelector('.btn-submit');
const status = form.querySelector('.form-status');

// L'adresse d'envoi vient de la configuration (attribut action pour la forme)
form.action = config.FORM_ENDPOINT || '';

// la valeur envoyée reste en français (stockage et validation serveur inchangés) ; seul le libellé est traduit
const eventLabel = (v) => (lang === 'en' ? t(`event.${v}`) : v);
select.options[0].textContent = t('booking.choose');
EVENT_TYPES.forEach((v) => select.add(new Option(eventLabel(v), v)));

/* ── « Autre » : ouverture animée ; masqué = valeur vidée, plus obligatoire ── */
function syncOther() {
  const open = select.value === OTHER;
  otherWrap.classList.toggle('is-open', open);
  otherWrap.inert = !open;
  otherInput.required = open;
  otherInput.setAttribute('aria-required', String(open));
  if (!open) {
    otherInput.value = '';
    showError('typeEvenementAutre', '');
  }
}
select.addEventListener('change', () => {
  syncOther();
  if (select.value === OTHER && !matchMedia('(pointer: coarse)').matches) otherInput.focus();
});

/* ── Lecture et validation ── */
const read = () => {
  const v = (n) => (form.elements[n]?.value || '').trim();
  return {
    prenom: v('prenom'),
    nom: v('nom'),
    postnom: v('postnom'),
    email: v('email'),
    whatsapp: v('whatsapp'),
    typeEvenement: v('typeEvenement'),
    typeEvenementAutre: select.value === OTHER ? v('typeEvenementAutre') : '',
  };
};

const FIELDS = ['prenom', 'nom', 'email', 'whatsapp', 'typeEvenement', 'typeEvenementAutre'];
const inputOf = (key) => form.querySelector(`[data-field="${key}"] input, [data-field="${key}"] select`);

function showError(key, msg) {
  const out = form.querySelector(`#e-${key}`);
  if (out) out.textContent = msg || '';
  const input = inputOf(key);
  if (input) input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  if (key === 'contact') {
    form.querySelector('.contact-group').classList.toggle('has-error', !!msg);
    ['email', 'whatsapp'].forEach((k) => {
      const i = inputOf(k);
      // la règle « au moins l'un des deux » marque les deux champs
      if (msg) i.setAttribute('aria-invalid', 'true');
      else if (!form.querySelector(`#e-${k}`).textContent) i.setAttribute('aria-invalid', 'false');
    });
  }
}

function check() {
  // messages dans la langue de la page (les règles restent celles de booking-rules.js)
  const errors = Object.fromEntries(Object.keys(validate(read())).map((k) => [k, t(`err.${k}`)]));
  FIELDS.forEach((k) => showError(k, errors[k]));
  showError('contact', errors.contact);
  return errors;
}

syncOther(); // état initial (ex. retour arrière du navigateur avec « Autre » déjà choisi)

let tried = false; // erreurs en temps réel seulement après la première tentative
form.addEventListener('input', () => { if (tried) check(); });
form.addEventListener('change', () => { if (tried) check(); });

/* ── Envoi ── */
let sending = false;
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (sending) return;
  tried = true;
  status.textContent = '';
  const errors = check();
  const keys = Object.keys(errors);
  if (keys.length) {
    // focus sur le premier champ en erreur
    const order = ['prenom', 'nom', 'contact', 'email', 'whatsapp', 'typeEvenement', 'typeEvenementAutre'];
    const first = order.find((k) => errors[k]);
    (first === 'contact' ? inputOf('email') : inputOf(first))?.focus();
    status.textContent = keys.length > 1 ? t('booking.fixMany', { n: keys.length }) : t('booking.fixOne');
    return;
  }

  // valide : le bouton est verrouillé tout de suite (pas de double envoi)
  setSending(true);
  let d = read();
  let payload = {
    prenom: d.prenom,
    nom: d.nom,
    postnom: d.postnom,
    email: d.email,
    whatsapp: d.whatsapp ? normalizePhone(d.whatsapp) : '',
    typeEvenement: d.typeEvenement,
    typeEvenementAutre: d.typeEvenementAutre,
    dateEnvoi: new Date().toISOString(),
  };
  // seules ces deux valeurs servent à la confirmation
  const summary = { prenom: payload.prenom, evenement: payload.typeEvenementAutre || eventLabel(payload.typeEvenement) };

  try {
    // Anti-spam : un robot a rempli le champ invisible → confirmation, sans rien traiter
    if (form.elements.site_web.value) { showConfirmation(summary); return; }
    // Pas d'adresse d'envoi (stockage pas encore branché) : rien n'est envoyé ni enregistré
    if (!config.FORM_ENDPOINT) {
      await new Promise((r) => setTimeout(r, 600));
      showConfirmation(summary);
      return;
    }
    const res = await fetch(config.FORM_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': config.FORM_CONTENT_TYPE || 'application/json' },
      body: JSON.stringify(payload),
      credentials: 'omit',
      referrerPolicy: 'strict-origin-when-cross-origin',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    // le serveur peut répondre { ok: false, errors: {...} } s'il refuse les données
    const body = await res.json().catch(() => ({}));
    if (body && body.ok === false) {
      Object.entries(body.errors || {}).forEach(([k, m]) => showError(k, m));
      throw new Error('refusé');
    }
    showConfirmation(summary);
  } catch {
    status.textContent = t('booking.failed');
    setSending(false);
  } finally {
    // aucune donnée du formulaire ne reste en mémoire
    payload = null;
    d = null;
  }
});

function setSending(on) {
  sending = on;
  submit.disabled = on;
  submit.classList.toggle('is-loading', on);
  submit.setAttribute('aria-busy', String(on));
  submit.querySelector('.btn-label').textContent = on ? t('booking.sending') : t('booking.send');
}

/** Remplace le formulaire (fondu) par le panneau de confirmation, puis vide le formulaire. */
function showConfirmation(summary) {
  // textContent uniquement : rien de ce qu'a saisi le visiteur n'est interprété comme du HTML
  done.querySelector('.booking-done-title').textContent = t('booking.thanks', { prenom: summary.prenom });
  done.querySelector('.booking-done-event').textContent = summary.evenement;
  const reveal = () => {
    form.hidden = true;
    form.reset();
    syncOther();
    form.querySelectorAll('[aria-invalid]').forEach((el) => el.setAttribute('aria-invalid', 'false'));
    form.querySelectorAll('.field-error').forEach((el) => { el.textContent = ''; });
    done.hidden = false;
    requestAnimationFrame(() => done.classList.add('is-in'));
    done.querySelector('.booking-done-title').focus();
    summary.prenom = summary.evenement = '';
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { reveal(); return; }
  form.classList.add('is-leaving');
  setTimeout(reveal, 320);
}
