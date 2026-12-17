/*
 * Configuration du site, modifiable sans recompiler (le fichier est copié tel quel dans dist/).
 *
 * TODO : brancher le stockage des demandes (Excel / Google Sheets, voir docs/GUIDE.md), puis
 *        ajouter le domaine de FORM_ENDPOINT à « connect-src » et « form-action » dans la
 *        politique de sécurité (Content-Security-Policy) de reserver.html.
 *
 * FORM_ENDPOINT : adresse qui reçoit les demandes de réservation (méthode POST, données en JSON).
 *   - Vide (état actuel) : rien n'est envoyé ni enregistré ; la confirmation s'affiche quand même.
 *   - Power Automate : coller l'URL du déclencheur « Lors de la réception d'une requête HTTP ».
 *   - Google Apps Script : coller l'URL de l'application web (…/exec).
 *   Voir docs/GUIDE.md, section « Relier le formulaire à Excel ».
 *
 * FORM_CONTENT_TYPE : 'application/json' par défaut.
 *   Pour Google Apps Script, mettre 'text/plain;charset=utf-8' : le corps reste du JSON,
 *   mais le navigateur n'envoie pas de requête préalable (CORS) que Google refuserait.
 */
window.GK_CONFIG = {
  FORM_ENDPOINT: '',
  FORM_CONTENT_TYPE: 'application/json',
};
