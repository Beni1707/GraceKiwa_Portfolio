/**
 * Règles du formulaire de réservation (côté navigateur).
 * Les mêmes règles sont appliquées côté serveur : voir scripts/google-apps-script.gs
 * (à garder identiques si on les modifie ici).
 */

export const EVENT_TYPES = [
  'Mariage (complet)',
  'Mariage civil',
  'Mariage religieux',
  'Anniversaire',
  'Conférence',
  'Séance shooting (en studio)',
  'Séance shooting (à domicile)',
  'Événementiel',
  'Autre',
];
export const OTHER = 'Autre';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+\d{8,15}$/;

/** « +243 812-345.678 » → « +243812345678 » (espaces, tirets, points et parenthèses retirés). */
export const normalizePhone = (v = '') => v.replace(/[\s.\-()]/g, '');

export const MESSAGES = {
  prenom: 'Indiquez votre prénom.',
  nom: 'Indiquez votre nom.',
  email: 'Adresse e-mail invalide (exemple : nom@domaine.com).',
  whatsapp: 'Numéro invalide : commencez par l’indicatif du pays (+243…), puis 8 à 15 chiffres au total.',
  contact: 'Indiquez au moins votre adresse e-mail ou votre numéro WhatsApp.',
  typeEvenement: 'Choisissez un type d’événement.',
  typeEvenementAutre: 'Précisez le type d’événement.',
};

/**
 * Valide les données (déjà « trimées »). Renvoie un objet { champ: message } ;
 * vide si tout est correct. La clé « contact » porte la règle « e-mail OU WhatsApp ».
 */
export function validate(d) {
  const e = {};
  if (!d.prenom) e.prenom = MESSAGES.prenom;
  if (!d.nom) e.nom = MESSAGES.nom;
  if (d.email && !EMAIL_RE.test(d.email)) e.email = MESSAGES.email;
  if (d.whatsapp && !PHONE_RE.test(normalizePhone(d.whatsapp))) e.whatsapp = MESSAGES.whatsapp;
  if (!d.email && !d.whatsapp) e.contact = MESSAGES.contact;
  if (!EVENT_TYPES.includes(d.typeEvenement)) e.typeEvenement = MESSAGES.typeEvenement;
  else if (d.typeEvenement === OTHER && !d.typeEvenementAutre) e.typeEvenementAutre = MESSAGES.typeEvenementAutre;
  return e;
}
