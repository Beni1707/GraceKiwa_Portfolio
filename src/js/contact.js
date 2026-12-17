/**
 * Section « Me contacter » (données : src/data/contact.json).
 * Deux cartes : e-mail et téléphone. Toute la carte ouvre l'application (mailto: / tel:) ;
 * la valeur reste sélectionnable, et un bouton « Copier » la place dans le presse-papiers
 * (si le navigateur refuse, la valeur est simplement sélectionnée pour un Ctrl+C).
 */
import { esc, reveal } from './utils.js';
import contact from '../data/contact.json';
import { t } from './i18n.js';

export const ICONS = {
  email: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m3.8 6.6 8.2 6.3 8.2-6.3" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
  phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.2 3.5h2.4l1.5 4.2-2 1.4a11.5 11.5 0 0 0 5.8 5.8l1.4-2 4.2 1.5v2.4a2 2 0 0 1-2.2 2A15.8 15.8 0 0 1 5.2 5.7a2 2 0 0 1 2-2.2Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
};

/** Moyens de contact (utilisés aussi par le menu mobile). */
export const CONTACTS = [
  { key: 'email', label: t('contact.email'), value: contact.email, href: `mailto:${contact.email}`, action: t('contact.emailAction'), copy: t('contact.copyEmail') },
  { key: 'phone', label: t('contact.phone'), value: contact.phoneDisplay || contact.phone, href: `tel:${contact.phone}`, action: t('contact.phoneAction'), copy: t('contact.copyPhone') },
].filter((c) => c.value);

export function initContact({ reduced }) {
  const list = document.querySelector('.contact-list');
  list.innerHTML = CONTACTS.map((c) => `
    <li class="contact-card">
      <span class="contact-icon">${ICONS[c.key]}</span>
      <span class="contact-label">${c.label}</span>
      <span class="contact-value" translate="no">${esc(c.value)}</span>
      <a class="contact-link" href="${esc(c.href)}" aria-label="${c.action} ${esc(c.value)}"></a>
      <button type="button" class="contact-copy" data-copy="${esc(c.value)}" aria-label="${c.copy}">${t('contact.copy')}</button>
    </li>`).join('');

  list.addEventListener('click', async (e) => {
    const btn = e.target.closest('.contact-copy');
    if (!btn) return;
    const card = btn.closest('.contact-card');
    let ok = false;
    try {
      await navigator.clipboard.writeText(btn.dataset.copy);
      ok = true;
    } catch {
      // copie refusée (navigateur, permissions) : on sélectionne la valeur pour un copier manuel
      const range = document.createRange();
      range.selectNodeContents(card.querySelector('.contact-value'));
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range);
    }
    btn.textContent = ok ? t('contact.copied') : t('contact.selected');
    btn.classList.toggle('is-done', ok);
    clearTimeout(btn._t);
    btn._t = setTimeout(() => { btn.textContent = t('contact.copy'); btn.classList.remove('is-done'); }, 2000);
  });

  document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });
  if (!reduced) reveal(list, list.querySelectorAll('.contact-card'), { step: 120 });
}
