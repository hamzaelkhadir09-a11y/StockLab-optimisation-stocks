import type {
  ModeObjectif,
  PalierRemise,
  ParametresSpecifiques,
} from '../config';
import {
  calculerObjectifCommun,
  type DecompositionCout,
  type MetriqueSupplementaire,
  type ModeleStock,
} from './base';

function trierPaliers(paliers: PalierRemise[]): PalierRemise[] {
  const propres = paliers
    .filter((p) => Number.isFinite(p.min_q) && Number.isFinite(p.prix) && p.min_q >= 0 && p.prix > 0)
    .sort((a, b) => a.min_q - b.min_q);
  if (propres.length === 0) {
    return [{ min_q: 1, prix: 45 }];
  }
  return propres;
}

export function palierActif(Q: number, params: ParametresSpecifiques): PalierRemise {
  const tries = trierPaliers(params.paliers);
  let actif = tries[0];
  for (const p of tries) {
    if (Q >= p.min_q) {
      actif = p;
    } else {
      break;
    }
  }
  return actif;
}

function hPourPalier(H: number, prixPalier: number, params: ParametresSpecifiques): number {
  if (params.h_proportionnel) {
    return Math.max((params.taux_possession_pct / 100) * prixPalier, 1e-6);
  }
  return Math.max(H, 1e-6);
}

/**
 * Modèle 3 — EOQ avec remises quantitatives (all-units discounts).
 * La fonction de coût total inclut le coût d'achat annuel D·p(Q) car p varie par paliers.
 */
export const modeleRemises: ModeleStock = {
  id: 'remises',
  numero: 3,
  nom: 'EOQ avec remises quantitatives',
  nomCourt: 'Remises',
  description:
    'Coût total par paliers tarifaires : évalue l’optimum intérieur de chaque tranche et chaque seuil minimal.',
  fichierPython: 'modeles/remises.py',
  discontinu: true,
  formules: [
    { nom: 'Coût total palier k', expression: 'C(Q) = D·pₖ + (D·S)/Q + (Hₖ·Q)/2' },
    { nom: 'Possession proportionnelle', expression: 'Hₖ = i · pₖ (option activable)' },
    { nom: 'Dérivée intra-palier', expression: "C'(Q) = -D·S/Q² + Hₖ/2" },
    { nom: 'Optimum global', expression: 'Q* = argmin_{k} C(clip(Q_EOQ,k, minₖ, maxₖ))' },
  ],

  validerParametres(D, S, H, params) {
    if (D <= 0 || S <= 0) {
      return 'Les paramètres D et S doivent être strictement positifs.';
    }
    if (!params.h_proportionnel && H <= 0) {
      return 'Le coût de possession H doit être strictement positif.';
    }
    if (params.h_proportionnel && params.taux_possession_pct <= 0) {
      return 'Le taux de possession annuel doit être strictement positif.';
    }
    if (!params.paliers || params.paliers.length === 0) {
      return 'Ajoutez au moins un palier tarifaire.';
    }
    return null;
  },

  cout(D, S, H, Q, params) {
    const q = Math.max(Q, 1e-9);
    const palier = palierActif(q, params);
    const hk = hPourPalier(H, palier.prix, params);
    return D * palier.prix + (D * S) / q + (hk * q) / 2;
  },

  derivee_premiere(D, S, H, Q, params) {
    const q = Math.max(Q, 1e-9);
    const palier = palierActif(q, params);
    const hk = hPourPalier(H, palier.prix, params);
    return -(D * S) / (q * q) + hk / 2;
  },

  derivee_seconde(D, S, _H, Q) {
    const q = Math.max(Q, 1e-9);
    return (2 * D * S) / (q * q * q);
  },

  quantite_theorique(D, S, H, params) {
    const tries = trierPaliers(params.paliers);
    let meilleurQ = Math.max(tries[0].min_q, 1);
    let meilleurCout = Number.POSITIVE_INFINITY;

    for (let i = 0; i < tries.length; i++) {
      const p = tries[i];
      const borneInf = Math.max(p.min_q, 1);
      const borneSup = i < tries.length - 1 ? tries[i + 1].min_q - 1e-3 : Number.POSITIVE_INFINITY;
      const hk = hPourPalier(H, p.prix, params);
      const qEoq = Math.sqrt((2 * D * S) / hk);
      const qCandidat = Math.min(Math.max(qEoq, borneInf), borneSup);
      const coutCandidat = D * p.prix + (D * S) / qCandidat + (hk * qCandidat) / 2;
      if (coutCandidat < meilleurCout) {
        meilleurCout = coutCandidat;
        meilleurQ = qCandidat;
      }
    }
    return meilleurQ;
  },

  objectif(D, S, H, prix, prixVente, Q, mode: ModeObjectif, params: ParametresSpecifiques) {
    const c = this.cout(D, S, H, Q, params);
    // C(Q) inclut déjà D·p(Q)
    return calculerObjectifCommun(c, D, prix, prixVente, mode, true);
  },

  decomposition(D, S, H, _prix, Q, params): DecompositionCout {
    const q = Math.max(Q, 1e-9);
    const palier = palierActif(q, params);
    const hk = hPourPalier(H, palier.prix, params);
    const commande = (D * S) / q;
    const possession = (hk * q) / 2;
    const achat = D * palier.prix;
    const totalGestion = commande + possession;
    return {
      commande,
      possession,
      penurie: 0,
      achat,
      totalGestion,
      totalComplet: totalGestion + achat,
    };
  },

  metriquesSupplementaires(D, _S, H, _prix, Qstar, params): MetriqueSupplementaire[] {
    const tries = trierPaliers(params.paliers);
    const palier = palierActif(Qstar, params);
    const hk = hPourPalier(H, palier.prix, params);
    const econAchat = Math.max(0, (tries[0].prix - palier.prix) * D);
    return [
      { label: 'Prix unitaire retenu', valeur: palier.prix.toFixed(2), unite: '€/u' },
      { label: 'H effectif palier', valeur: hk.toFixed(2), unite: '€/u/an' },
      { label: 'Économie sur achat', valeur: econAchat.toFixed(0), unite: '€/an' },
    ];
  },
};
