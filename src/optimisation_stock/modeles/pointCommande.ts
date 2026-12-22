import type { ModeObjectif, ParametresSpecifiques } from '../config';
import {
  calculerObjectifCommun,
  inverseCdfNormale,
  type DecompositionCout,
  type MetriqueSupplementaire,
  type ModeleStock,
} from './base';

export function calculerPointCommande(D: number, params: ParametresSpecifiques) {
  const jours = Math.max(params.jours_par_an, 1);
  const L = Math.max(params.L_delai_jours, 0);
  const dMoy = D / jours;
  const muL = dMoy * L;
  const sigmaL = Math.max(params.sigma_jour, 0) * Math.sqrt(L);
  const z = inverseCdfNormale(params.niveau_service);
  const stockSecurite = Math.max(0, z * sigmaL);
  const pointCommande = muL + stockSecurite;
  return { dMoy, muL, sigmaL, z, stockSecurite, pointCommande };
}

/**
 * Modèle 4 — Point de commande avec délai L_delai_jours et stock de sécurité.
 */
export const modelePointCommande: ModeleStock = {
  id: 'point_commande',
  numero: 4,
  nom: 'Point de commande & stock de sécurité',
  nomCourt: 'Point cmd',
  description:
    'Détermine le seuil de déclenchement R = μ_L + z·σ_L pour absorber la variabilité de demande durant le délai L.',
  fichierPython: 'modeles/point_commande.py',
  formules: [
    { nom: 'Stock de sécurité', expression: 'SS = z · σ_jour · √L_delai_jours' },
    { nom: 'Point de commande', expression: 'R = (D / J) · L_delai_jours + SS' },
    { nom: 'Coût annuel', expression: 'C(Q) = (D·S)/Q + H·(Q/2 + SS)' },
    { nom: 'Quantité optimale', expression: 'Q* = √(2·D·S / H)' },
  ],

  validerParametres(D, S, H, params) {
    if (D <= 0 || S <= 0 || H <= 0) {
      return 'Les paramètres D, S et H doivent être strictement positifs.';
    }
    if (params.L_delai_jours < 0) {
      return 'Le délai L_delai_jours ne peut pas être négatif.';
    }
    if (params.niveau_service <= 0.5 || params.niveau_service >= 0.9999) {
      return 'Le niveau de service doit être compris entre 50 % et 99,99 %.';
    }
    return null;
  },

  cout(D, S, H, Q, params) {
    const q = Math.max(Q, 1e-9);
    const { stockSecurite } = calculerPointCommande(D, params);
    return (D * S) / q + H * (q / 2 + stockSecurite);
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

  decomposition(D, S, H, prix, Q, params): DecompositionCout {
    const q = Math.max(Q, 1e-9);
    const { stockSecurite } = calculerPointCommande(D, params);
    const commande = (D * S) / q;
    const possession = H * (q / 2 + stockSecurite);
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

  metriquesSupplementaires(D, _S, H, _prix, _Qstar, params): MetriqueSupplementaire[] {
    const { stockSecurite, pointCommande, z } = calculerPointCommande(D, params);
    return [
      { label: 'Point de commande R', valeur: pointCommande.toFixed(1), unite: 'u' },
      { label: 'Stock de sécurité SS', valeur: stockSecurite.toFixed(1), unite: 'u' },
      { label: 'Facteur z (H·SS)', valeur: `${z.toFixed(2)} (${(H * stockSecurite).toFixed(0)} €)` },
    ];
  },
};
