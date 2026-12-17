/**
 * Séquence d'images de l'appareil photo (procédé « pages produit Apple »).
 * Les frames WebP sont chargées progressivement : d'abord quelques images-clés
 * réparties sur toute la séquence (le scroll est utilisable tout de suite),
 * puis le reste par ordre. drawNearest() dessine la frame chargée la plus proche.
 */
import manifest from '../data/frames-manifest.json'; // écrit par scripts/detour-frames.py

export class FrameSequence {
  /** @param {'desktop'|'mobile'} variant */
  constructor(variant) {
    this.variant = variant;
    this.count = manifest[variant];
    this.images = new Array(this.count).fill(null);
    this.onFrameLoaded = null;
  }

  url(i) {
    return `camera/${this.variant}/frame_${String(i + 1).padStart(3, '0')}.webp`;
  }

  /** Lance le chargement. Résout quand la première frame est prête. */
  load() {
    const order = [];
    const seen = new Set();
    const push = (i) => { if (!seen.has(i) && i >= 0 && i < this.count) { seen.add(i); order.push(i); } };
    push(0);
    for (let step = 16; step >= 1; step = Math.floor(step / 2)) {
      for (let i = 0; i < this.count; i += step) push(i);
    }
    push(this.count - 1);

    const first = this.fetch(0);
    // 6 requêtes en parallèle au maximum, pour ne pas étouffer le reste de la page
    let cursor = 1;
    const next = () => {
      if (cursor >= order.length) return;
      const i = order[cursor++];
      this.fetch(i).finally(next);
    };
    first.finally(() => { for (let k = 0; k < 6; k++) next(); });
    return first;
  }

  fetch(i) {
    return new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = this.url(i);
      // une image absente ou illisible n'est jamais gardée (drawImage la refuserait)
      const ok = () => {
        if (!img.naturalWidth) { resolve(null); return; }
        this.images[i] = img; this.onFrameLoaded?.(i); resolve(img);
      };
      if (img.decode) img.decode().then(ok, () => resolve(null));
      else { img.onload = ok; img.onerror = () => resolve(null); }
    });
  }

  /** Renvoie la frame chargée la plus proche de l'index demandé. */
  nearest(i) {
    if (this.images[i]) return this.images[i];
    for (let d = 1; d < this.count; d++) {
      if (this.images[i - d]) return this.images[i - d];
      if (this.images[i + d]) return this.images[i + d];
    }
    return null;
  }
}
