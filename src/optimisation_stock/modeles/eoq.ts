import type { ModeObjectif, ParametresSpecifiques } from '../config';
import {
  calculerObjectifCommun,
  type DecompositionCout,
  type MetriqueSupplementaire,
  type ModeleStock,
} from './base';

/**
 * Modèle 0 — EOQ classique (Formule de Wilson).
 */
export const modeleEOQ: ModeleStock = {
  id: 'eoq',
  numero: 0,
  nom: 'EOQ classique (Wilson)',
  nomCourt: 'EOQ',
  description:
    'Modèle déterministe de référence sans rupture ni remise, équilibrant coût de passation et coût de possession.',
  fichierPython: 'modeles/eoq.py',
  formules: [
    { nom: 'Coût de gestion', expression: 'C(Q) = (D·S)/Q + (H·Q)/2' },
    { nom: 'Dérivée première', expression: "C'(Q) = -D·S/Q² + H/2" },
    { nom: 'Dérivée seconde', expression: "C''(Q) = 2·D·S/Q³" },
    { nom: 'Quantité optimale', expression: 'Q* = √(2·D·S / H)' },
  ],

  validerParametres(D, S, H) {
    if (D <= 0) return 'La demande annuelle D doit être strictement positive.';
    if (S <= 0) return 'Le coût de passation S doit être strictement positif.';
    if (H <= 0) return 'Le coût de possession H doit être strictement positif.';
    return null;
  },

  cout(D, S, H, Q) {
    const q = Math.max(Q, 1e-9);
    return (D * S) / q + (H * q) / 2;
  },

  derivee_premiere(D, S, H, Q) {
    const q = Math.max(Q, 1e-9);
    return -(D * S) / (q * q) + H / 2;
  },

  derivee_seconde(D, S, _H, Q) {
    const q = Math.max(Q, 1e-9);
    return (2 * D * S) / (q * q * q);
  },

  quantite_theorique(D, S, H) {
    return Math.sqrt((2 * D * S) / Math.max(H, 1e-9));
  },

  objectif(D, S, H, prix, prixVente, Q, mode: ModeObjectif, params: ParametresSpecifiques) {
    const c = this.cout(D, S, H, Q, params);
    return calculerObjectifCommun(c, D, prix, prixVente, mode, false);
  },

  decomposition(D, S, H, prix, Q) {
    const q = Math.max(Q, 1e-9);
    const commande = (D * S) / q;
    const possession = (H * q) / 2;
    const achat = D * prix;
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

  metriquesSupplementaires(_D, _S, _H, _prix, Qstar): MetriqueSupplementaire[] {
    return [
      { label: 'Stock moyen', valeur: (Qstar / 2).toFixed(1), unite: 'u' },
      { label: 'Stock maximal', valeur: Qstar.toFixed(1), unite: 'u' },
    ];
  },
};
