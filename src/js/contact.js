/**
 * Section 5 : Contact (données : src/data/contact.json, fichier de configuration unique).
 * Une valeur vide affiche « À fournir » et le lien reste désactivé.
 */
import { esc, reveal } from './utils.js';
import { siInstagram } from 'simple-icons';
import contact from '../data/contact.json';

export const ICONS = {
  email: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="m3.8 6.6 8.2 6.3 8.2-6.3" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
  phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.2 3.5h2.4l1.5 4.2-2 1.4a11.5 11.5 0 0 0 5.8 5.8l1.4-2 4.2 1.5v2.4a2 2 0 0 1-2.2 2A15.8 15.8 0 0 1 5.2 5.7a2 2 0 0 1 2-2.2Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
  // LinkedIn n'est plus distribué par Simple Icons : pastille neutre « in ».
  // TODO : remplacer par le logo officiel (kit presse LinkedIn) si souhaité.
  linkedin: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4" fill="none" stroke="currentColor" stroke-width="1.4"/><text x="12" y="16.3" text-anchor="middle" font-family="Jost, sans-serif" font-size="10" font-weight="400" fill="currentColor">in</text></svg>',
  instagram: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${siInstagram.path}"/></svg>`,
};

export function initContact({ reduced }) {
  const ul = document.querySelector('.contact-list');
  const c = contact;
  const links = [
    { key: 'email', label: 'E-mail', value: c.email, href: c.email && `mailto:${c.email}` },
    { key: 'phone', label: 'Téléphone', value: c.phoneDisplay || c.phone, href: c.phone && `tel:${c.phone.replace(/[^\d+]/g, '')}` },
    { key: 'linkedin', label: 'LinkedIn', value: c.linkedin && c.linkedin.replace(/^https?:\/\/(www\.)?/, ''), href: c.linkedin, external: true },
    { key: 'instagram', label: 'Instagram', value: c.instagramHandle || (c.instagram && c.instagram.replace(/^https?:\/\/(www\.)?/, '')), href: c.instagram, external: true },
  ];

  ul.innerHTML = links.map((l) => {
    const body = `<span class="contact-icon">${ICONS[l.key]}</span>
      <span class="contact-text"><span class="contact-label">${l.label}</span>
      <span class="contact-value ${l.href ? '' : 'todo-text'}">${l.href ? esc(l.value) : 'À fournir'}</span></span>
      <span class="contact-arrow" aria-hidden="true">↗</span>`;
    return l.href
      ? `<li><a class="contact-link" href="${esc(l.href)}" ${l.external ? 'target="_blank" rel="noopener noreferrer"' : ''}>${body}</a></li>`
      : `<li><a class="contact-link is-disabled" aria-disabled="true" role="link">${body}</a></li>`;
  }).join('');

  document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });

  if (!reduced) {
    reveal(ul, ul.children, { step: 80 });
  }
}
