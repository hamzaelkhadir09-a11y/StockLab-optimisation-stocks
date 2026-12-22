import type { ModeObjectif, ParametresSpecifiques } from '../config';
import {
  calculerObjectifCommun,
  cdfNormale,
  fonctionPerteNormale,
  inverseCdfNormale,
  type DecompositionCout,
  type MetriqueSupplementaire,
  type ModeleStock,
} from './base';

export interface EtatStochastique {
  dMoy: number;
  muL: number;
  sigmaL: number;
  z: number;
  niveauService: number;
  stockSecurite: number;
  pointCommande: number;
  perteNormale: number;
  penurieAttendueCycle: number;
  qOptimal: number;
}

/**
 * Résolution couplée de Hadley–Whitin (Q*, R*) pour une demande normale sur délai L.
 * Si `z_optimal_auto` est faux, z est fixé par `niveau_service`.
 */
export function resoudreHadleyWhitin(
  D: number,
  S: number,
  H: number,
  params: ParametresSpecifiques
): EtatStochastique {
  const jours = Math.max(params.jours_par_an, 1);
  const L = Math.max(params.L_delai_jours, 0.1);
  const dMoy = D / jours;
  const muL = dMoy * L;
  const sigmaL = Math.max(params.sigma_jour, 0) * Math.sqrt(L);
  const pi = Math.max(params.cout_penurie_unite, 1e-6);

  if (!params.z_optimal_auto || sigmaL < 1e-9) {
    const z = sigmaL < 1e-9 ? 0 : inverseCdfNormale(params.niveau_service);
    const Lz = fonctionPerteNormale(z);
    const qOptimal = Math.sqrt((2 * D * (S + pi * sigmaL * Lz)) / Math.max(H, 1e-9));
    const stockSecurite = Math.max(0, z * sigmaL);
    return {
      dMoy,
      muL,
      sigmaL,
      z,
      niveauService: cdfNormale(z),
      stockSecurite,
      pointCommande: muL + stockSecurite,
      perteNormale: Lz,
      penurieAttendueCycle: sigmaL * Lz,
      qOptimal,
    };
  }

  let q = Math.sqrt((2 * D * S) / Math.max(H, 1e-9));
  let z = inverseCdfNormale(0.95);
  let Lz = fonctionPerteNormale(z);

  for (let i = 0; i < 40; i++) {
    const pRupture = (H * q) / Math.max(pi * D, 1e-9);
    const niveau = Math.min(Math.max(1 - pRupture, 0.501), 0.9999);
    z = inverseCdfNormale(niveau);
    Lz = fonctionPerteNormale(z);
    const qNext = Math.sqrt((2 * D * (S + pi * sigmaL * Lz)) / Math.max(H, 1e-9));
    if (Math.abs(qNext - q) < 1e-7) {
      q = qNext;
      break;
    }
    q = qNext;
  }

  const stockSecurite = Math.max(0, z * sigmaL);
  return {
    dMoy,
    muL,
    sigmaL,
    z,
    niveauService: cdfNormale(z),
    stockSecurite,
    pointCommande: muL + stockSecurite,
    perteNormale: Lz,
    penurieAttendueCycle: sigmaL * Lz,
    qOptimal: q,
  };
}

/**
 * Modèle 5 — Demande stochastique (loi normale, politique (Q, R) de Hadley–Whitin).
 */
export const modeleStochastique: ModeleStock = {
  id: 'stochastique',
  numero: 5,
  nom: 'Demande stochastique (loi normale)',
  nomCourt: 'Stochastique',
  description:
    'Politique continue (Q, R) avec demande normale durant le délai L et pénurie espérée calculée via la fonction de perte L(z).',
  fichierPython: 'modeles/stochastique.py',
  formules: [
    { nom: 'Perte normale', expression: 'L(z) = φ(z) − z·(1 − Φ(z))' },
    { nom: 'Coût espéré', expression: 'E[C(Q)] = D·(S + π·σ_L·L(z))/Q + H·(Q/2 + z·σ_L)' },
    { nom: 'Dérivée première', expression: "E[C'(Q)] = -D·(S + π·σ_L·L(z))/Q² + H/2" },
    { nom: 'Optimum couplé', expression: '1−Φ(z*) = H·Q*/(π·D)  ;  Q* = √(2D(S+π·σ_L·L(z*))/H)' },
  ],

  validerParametres(D, S, H, params) {
    if (D <= 0 || S <= 0 || H <= 0) {
      return 'Les paramètres D, S et H doivent être strictement positifs.';
    }
    if (params.L_delai_jours <= 0) {
      return 'Le délai L_delai_jours doit être strictement positif.';
    }
    if (params.sigma_jour < 0) {
      return 'L’écart-type journalier σ ne peut pas être négatif.';
    }
    if (params.cout_penurie_unite <= 0) {
      return 'Le coût de pénurie unitaire π doit être strictement positif.';
    }
    return null;
  },

  cout(D, S, H, Q, params) {
    const q = Math.max(Q, 1e-9);
    const e = resoudreHadleyWhitin(D, S, H, params);
    const pi = Math.max(params.cout_penurie_unite, 1e-6);
    const sEff = S + pi * e.penurieAttendueCycle;
    return (D * sEff) / q + H * (q / 2 + e.stockSecurite);
  },

  derivee_premiere(D, S, H, Q, params) {
    const q = Math.max(Q, 1e-9);
    const e = resoudreHadleyWhitin(D, S, H, params);
    const pi = Math.max(params.cout_penurie_unite, 1e-6);
    const sEff = S + pi * e.penurieAttendueCycle;
    return -(D * sEff) / (q * q) + H / 2;
  },

  derivee_seconde(D, S, H, Q, params) {
    const q = Math.max(Q, 1e-9);
    const e = resoudreHadleyWhitin(D, S, H, params);
    const pi = Math.max(params.cout_penurie_unite, 1e-6);
    const sEff = S + pi * e.penurieAttendueCycle;
    return (2 * D * sEff) / (q * q * q);
  },

  quantite_theorique(D, S, H, params) {
    return resoudreHadleyWhitin(D, S, H, params).qOptimal;
  },

  objectif(D, S, H, prix, prixVente, Q, mode: ModeObjectif, params: ParametresSpecifiques) {
    const c = this.cout(D, S, H, Q, params);
    return calculerObjectifCommun(c, D, prix, prixVente, mode, false);
  },

  decomposition(D, S, H, prix, Q, params): DecompositionCout {
    const q = Math.max(Q, 1e-9);
    const e = resoudreHadleyWhitin(D, S, H, params);
    const pi = Math.max(params.cout_penurie_unite, 1e-6);
    const commande = (D * S) / q;
    const penurie = (D / q) * pi * e.penurieAttendueCycle;
    const possession = H * (q / 2 + e.stockSecurite);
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

  metriquesSupplementaires(D, S, H, _prix, _Qstar, params): MetriqueSupplementaire[] {
    const e = resoudreHadleyWhitin(D, S, H, params);
    return [
      { label: 'Point de commande R*', valeur: e.pointCommande.toFixed(1), unite: 'u' },
      { label: 'Stock de sécurité SS', valeur: e.stockSecurite.toFixed(1), unite: 'u' },
      { label: 'Niveau de service', valeur: (e.niveauService * 100).toFixed(2), unite: '%' },
    ];
  },
};
