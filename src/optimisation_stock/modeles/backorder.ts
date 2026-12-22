import type { ModeObjectif, ParametresSpecifiques } from '../config';
import {
  calculerObjectifCommun,
  type DecompositionCout,
  type MetriqueSupplementaire,
  type ModeleStock,
} from './base';

function hEffectif(H: number, coutRupture: number): number {
  const cr = Math.max(coutRupture, 1e-6);
  return (H * cr) / (H + cr);
}

/**
 * Modèle 1 — EOQ avec ruptures de stock planifiées (backorder).
 * Au niveau optimal de pénurie B*(Q) = Q · H / (H + Cr),
 * le coût total réduit dépend uniquement de Q via H_eff = H·Cr / (H + Cr).
 */
export const modeleBackorder: ModeleStock = {
  id: 'backorder',
  numero: 1,
  nom: 'EOQ avec ruptures (backorder)',
  nomCourt: 'Backorder',
  description:
    'Autorise des commandes différées moyennant un coût unitaire de pénurie Cr. Réduit le stock maximal et augmente Q*.',
  fichierPython: 'modeles/backorder.py',
  formules: [
    { nom: 'Coût effectif', expression: 'H_eff = (H·Cr) / (H + Cr)' },
    { nom: 'Coût réduit', expression: 'C(Q) = (D·S)/Q + (H_eff·Q)/2' },
    { nom: 'Dérivée première', expression: "C'(Q) = -D·S/Q² + H_eff/2" },
    { nom: 'Quantité optimale', expression: 'Q* = √(2·D·S/H · (H+Cr)/Cr)' },
  ],

  validerParametres(D, S, H, params) {
    if (D <= 0 || S <= 0 || H <= 0) {
      return 'Les paramètres D, S et H doivent être strictement positifs.';
    }
    if (params.cout_rupture <= 0) {
      return 'Le coût de rupture Cr doit être strictement positif.';
    }
    return null;
  },

  cout(D, S, H, Q, params) {
    const q = Math.max(Q, 1e-9);
    const he = hEffectif(H, params.cout_rupture);
    return (D * S) / q + (he * q) / 2;
  },

  derivee_premiere(D, S, H, Q, params) {
    const q = Math.max(Q, 1e-9);
    const he = hEffectif(H, params.cout_rupture);
    return -(D * S) / (q * q) + he / 2;
  },

  derivee_seconde(D, S, _H, Q) {
    const q = Math.max(Q, 1e-9);
    return (2 * D * S) / (q * q * q);
  },

  quantite_theorique(D, S, H, params) {
    const he = hEffectif(H, params.cout_rupture);
    return Math.sqrt((2 * D * S) / Math.max(he, 1e-9));
  },

  objectif(D, S, H, prix, prixVente, Q, mode: ModeObjectif, params: ParametresSpecifiques) {
    const c = this.cout(D, S, H, Q, params);
    return calculerObjectifCommun(c, D, prix, prixVente, mode, false);
  },

  decomposition(D, S, H, prix, Q, params): DecompositionCout {
    const q = Math.max(Q, 1e-9);
    const cr = Math.max(params.cout_rupture, 1e-6);
    const ratioStock = cr / (H + cr);
    const ratioRupture = H / (H + cr);
    const iMax = q * ratioStock;
    const bMax = q * ratioRupture;
    const commande = (D * S) / q;
    const possession = (H * iMax * iMax) / (2 * q);
    const penurie = (cr * bMax * bMax) / (2 * q);
    const achat = D * prix;
    const totalGestion = commande + possession + penurie;
    return {
      commande,
      possession,
      penurie,
      achat,
      totalGestion,
      totalComplet: totalGestion + achat,
    };
  },

  metriquesSupplementaires(_D, _S, H, _prix, Qstar, params): MetriqueSupplementaire[] {
    const cr = Math.max(params.cout_rupture, 1e-6);
    const iMax = (Qstar * cr) / (H + cr);
    const bMax = (Qstar * H) / (H + cr);
    const tauxServiceTemps = (cr / (H + cr)) * 100;
    return [
      { label: 'Stock maximal Iₘₐₓ', valeur: iMax.toFixed(1), unite: 'u' },
      { label: 'Rupture max B*', valeur: bMax.toFixed(1), unite: 'u' },
      { label: 'Temps sans rupture', valeur: tauxServiceTemps.toFixed(1), unite: '%' },
    ];
  },
};
