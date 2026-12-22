import type { ModeObjectif, ParametresSpecifiques } from '../config';
import {
  calculerObjectifCommun,
  type DecompositionCout,
  type MetriqueSupplementaire,
  type ModeleStock,
} from './base';

function facteurEPQ(D: number, P: number): number {
  if (P <= D) return 1e-6;
  return 1 - D / P;
}

/**
 * Modèle 2 — EPQ (Economic Production Quantity) : réapprovisionnement progressif.
 */
export const modeleEPQ: ModeleStock = {
  id: 'epq',
  numero: 2,
  nom: 'EPQ — Production progressive',
  nomCourt: 'EPQ',
  description:
    'Le lot de taille Q est fabriqué à cadence finie P > D tandis que la demande consomme simultanément le stock.',
  fichierPython: 'modeles/epq.py',
  formules: [
    { nom: 'Facteur de stock', expression: 'α = 1 − D/P' },
    { nom: 'Coût de gestion', expression: 'C(Q) = (D·S)/Q + (H·α·Q)/2' },
    { nom: 'Dérivée première', expression: "C'(Q) = -D·S/Q² + (H·α)/2" },
    { nom: 'Quantité optimale', expression: 'Q* = √(2·D·S / (H·(1 − D/P)))' },
  ],

  validerParametres(D, S, H, params) {
    if (D <= 0 || S <= 0 || H <= 0) {
      return 'Les paramètres D, S et H doivent être strictement positifs.';
    }
    if (params.taux_production <= D) {
      return 'La cadence de production P doit être strictement supérieure à la demande D.';
    }
    return null;
  },

  cout(D, S, H, Q, params) {
    const q = Math.max(Q, 1e-9);
    const alpha = facteurEPQ(D, params.taux_production);
    return (D * S) / q + (H * alpha * q) / 2;
  },

  derivee_premiere(D, S, H, Q, params) {
    const q = Math.max(Q, 1e-9);
    const alpha = facteurEPQ(D, params.taux_production);
    return -(D * S) / (q * q) + (H * alpha) / 2;
  },

  derivee_seconde(D, S, _H, Q) {
    const q = Math.max(Q, 1e-9);
    return (2 * D * S) / (q * q * q);
  },

  quantite_theorique(D, S, H, params) {
    const alpha = facteurEPQ(D, params.taux_production);
    return Math.sqrt((2 * D * S) / Math.max(H * alpha, 1e-9));
  },

  objectif(D, S, H, prix, prixVente, Q, mode: ModeObjectif, params: ParametresSpecifiques) {
    const c = this.cout(D, S, H, Q, params);
    return calculerObjectifCommun(c, D, prix, prixVente, mode, false);
  },

  decomposition(D, S, H, prix, Q, params): DecompositionCout {
    const q = Math.max(Q, 1e-9);
    const alpha = facteurEPQ(D, params.taux_production);
    const commande = (D * S) / q;
    const possession = (H * alpha * q) / 2;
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

  metriquesSupplementaires(D, _S, _H, _prix, Qstar, params): MetriqueSupplementaire[] {
    const alpha = facteurEPQ(D, params.taux_production);
    const iMax = Qstar * alpha;
    const dureeProdJours = (Qstar / Math.max(params.taux_production, 1e-6)) * params.jours_par_an;
    const tauxUtilisation = (D / Math.max(params.taux_production, 1e-6)) * 100;
    return [
      { label: 'Stock maximal Iₘₐₓ', valeur: iMax.toFixed(1), unite: 'u' },
      { label: 'Durée de production', valeur: dureeProdJours.toFixed(1), unite: 'j' },
      { label: 'Utilisation machine', valeur: tauxUtilisation.toFixed(1), unite: '%' },
    ];
  },
};
