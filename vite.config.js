import { createHash } from 'node:crypto';
import { defineConfig } from 'vite';

/*
 * Adresse publique : https://beni1707.github.io/grace-kiwa-portfolio/
 * - sur GitHub (workflow de déploiement, variable GITHUB_ACTIONS) : base « /grace-kiwa-portfolio/ » ;
 * - en local : chemins relatifs (« ./ »), pour que dist/index.html s'ouvre aussi d'un double-clic.
 * Les chemins écrits dans le code et les données (albums/…, accueil/…, camera/…) sont relatifs :
 * ils fonctionnent dans les deux cas.
 */
const REPO_BASE = '/grace-kiwa-portfolio/';

/**
 * Le build doit pouvoir s'ouvrir d'un double-clic sur dist/index.html (file://),
 * pas seulement depuis un serveur. Les navigateurs refusent les <script type="module">
 * et l'attribut crossorigin en file:// : on produit donc un script classique (IIFE),
 * chargé en `defer`.
 *
 * Le format IIFE n'accepte qu'une page par build : `npm run build` compile donc
 * index.html, puis reserver.html (`--mode reserver`) dans le même dossier dist/.
 */
const fileProtocolFriendly = () => ({
  name: 'file-protocol-friendly',
  apply: 'build',
  enforce: 'post',
  transformIndexHtml(html) {
    return html
      .replace(/<script type="module" crossorigin/g, '<script defer')
      .replace(/<script type="module"/g, '<script defer')
      // seulement sur nos propres fichiers (la préconnexion Google Fonts garde le sien)
      .replace(/<link rel="stylesheet" crossorigin href="(?!https?:)/g, '<link rel="stylesheet" href="');
  },
});

/**
 * Politique de sécurité (meta Content-Security-Policy écrite dans les pages) :
 * - au build : l'empreinte SHA-256 de chaque script en ligne est calculée et insérée
 *   à la place de __INLINE_SCRIPT_HASHES__ (aucune empreinte à tenir à jour à la main) ;
 * - en développement : la balise est retirée, sinon elle bloquerait le rechargement à chaud de Vite.
 */
const contentSecurityPolicy = () => ({
  name: 'content-security-policy',
  enforce: 'post',
  transformIndexHtml(html, ctx) {
    if (ctx.server) return html.replace(/\s*<meta http-equiv="Content-Security-Policy"[^>]*>/, '');
    const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
      .map(([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`);
    return html.replace('__INLINE_SCRIPT_HASHES__', hashes.join(' '));
  },
});

export default defineConfig(({ mode }) => {
  const page = mode === 'reserver' ? 'reserver.html' : 'index.html';
  return {
    base: process.env.GITHUB_ACTIONS ? REPO_BASE : './',
    server: { open: false },
    plugins: [fileProtocolFriendly(), contentSecurityPolicy()],
    build: {
      target: 'es2020',
      assetsInlineLimit: 0,
      modulePreload: false,
      cssCodeSplit: false,
      emptyOutDir: mode !== 'reserver',
      rollupOptions: {
        input: page,
        output: { format: 'iife' },
      },
    },
  };
});
