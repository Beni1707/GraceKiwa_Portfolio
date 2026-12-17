/**
 * Réception des demandes de réservation dans une feuille Google Sheets
 * (exportable en Excel : Fichier › Télécharger › Microsoft Excel).
 *
 * Installation (5 minutes) :
 *  1. Créer une feuille Google Sheets, nommer l'onglet « Réservations ».
 *  2. Extensions › Apps Script, coller ce fichier, enregistrer.
 *  3. Déployer › Nouveau déploiement › type « Application Web » :
 *       Exécuter en tant que : Moi ; Qui a accès : Tout le monde.
 *  4. Copier l'URL (…/exec) dans public/config.js :
 *       FORM_ENDPOINT: 'https://script.google.com/macros/s/…/exec',
 *       FORM_CONTENT_TYPE: 'text/plain;charset=utf-8',
 *
 * Validation côté serveur : mêmes règles que src/js/booking-rules.js.
 * Une requête invalide est refusée ({ ok: false, errors }) et rien n'est écrit.
 */

const SHEET_NAME = 'Réservations';
const HEADERS = ['dateEnvoi', 'prenom', 'nom', 'postnom', 'email', 'whatsapp', 'typeEvenement', 'typeEvenementAutre'];
const EVENT_TYPES = [
  'Mariage (complet)', 'Mariage civil', 'Mariage religieux', 'Anniversaire', 'Conférence',
  'Séance shooting (en studio)', 'Séance shooting (à domicile)', 'Événementiel', 'Autre',
];

function doPost(e) {
  let data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return json({ ok: false, errors: { form: 'Données illisibles.' } });
  }

  // Nettoyage : chaînes uniquement, espaces retirés, longueur limitée
  const clean = {};
  HEADERS.forEach((k) => { clean[k] = String(data[k] == null ? '' : data[k]).trim().slice(0, 200); });
  clean.whatsapp = clean.whatsapp.replace(/[\s.\-()]/g, '');
  if (data.site_web) return json({ ok: true }); // robot (champ anti-spam rempli)
  if (clean.typeEvenement !== 'Autre') clean.typeEvenementAutre = '';

  const errors = validate(clean);
  if (Object.keys(errors).length) return json({ ok: false, errors: errors });

  // Protection contre l'injection de formules dans le tableur
  const safe = (v) => (/^[=+\-@]/.test(v) && !/^\+\d+$/.test(v) ? "'" + v : v);
  clean.dateEnvoi = new Date().toISOString(); // date du serveur, plus fiable que celle du navigateur

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const book = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = book.getSheetByName(SHEET_NAME) || book.insertSheet(SHEET_NAME);
    if (sheet.getLastRow() === 0) sheet.appendRow(HEADERS);
    sheet.appendRow(HEADERS.map((k) => safe(clean[k])));
  } finally {
    lock.releaseLock();
  }
  return json({ ok: true });
}

function validate(d) {
  const e = {};
  if (!d.prenom) e.prenom = 'Indiquez votre prénom.';
  if (!d.nom) e.nom = 'Indiquez votre nom.';
  if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) e.email = 'Adresse e-mail invalide.';
  if (d.whatsapp && !/^\+\d{8,15}$/.test(d.whatsapp)) e.whatsapp = 'Numéro WhatsApp invalide.';
  if (!d.email && !d.whatsapp) e.contact = 'Indiquez au moins votre adresse e-mail ou votre numéro WhatsApp.';
  if (EVENT_TYPES.indexOf(d.typeEvenement) === -1) e.typeEvenement = 'Choisissez un type d’événement.';
  else if (d.typeEvenement === 'Autre' && !d.typeEvenementAutre) e.typeEvenementAutre = 'Précisez le type d’événement.';
  return e;
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
