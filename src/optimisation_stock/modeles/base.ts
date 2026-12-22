import type {
  ModeObjectif,
  ModeleId,
  ParametresSpecifiques,
} from '../config';

/**
 * Fonctions mathématiques utilitaires (loi normale centrée réduite).
 */
export function pdfNormale(z: number): number {
  return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
}

/**
 * Approximation rationnelle d'Abramowitz & Stegun (erreur < 7.5e-8).
 */
export function cdfNormale(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989422804014327 * Math.exp(-0.5 * z * z);
  const poly =
    t *
    (0.31938153 +
      t *
        (-0.356563782 +
          t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  const p = d * poly;
  return z >= 0 ? 1 - p : p;
}

/**
 * Quantile de la loi normale centrée réduite (inverse de CDF) par approximation Acklam.
 */
export function inverseCdfNormale(prob: number): number {
  const p = Math.min(Math.max(prob, 1e-6), 1 - 1e-6);
  const a1 = -39.69683028665376;
  const a2 = 220.9460984245205;
  const a3 = -275.9285104469687;
  const a4 = 138.357751867269;
  const a5 = -30.66479806614716;
  const a6 = 2.506628277459239;

  const b1 = -54.47609879822406;
  const b2 = 161.5858368580409;
  const b3 = -155.6989798598866;
  const b4 = 66.80131188771972;
  const b5 = -13.28068155288572;

  const c1 = -0.007784894002430293;
  const c2 = -0.3223964580411365;
  const c3 = -2.400758277161838;
  const c4 = -2.549732539343734;
  const c5 = 4.374664141464968;
  const c6 = 2.938163982698783;

  const d1 = 0.007784695709041462;
  const d2 = 0.3224671290700398;
  const d3 = 2.445134137142996;
  const d4 = 3.754408661907416;

  const pLow = 0.02425;
  const pHigh = 1 - pLow;

  if (p < pLow) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (
      (((((c1 * q + c2) * q + c3) * q + c4) * q + c5) * q + c6) /
      ((((d1 * q + d2) * q + d3) * q + d4) * q + 1)
    );
  }
  if (p <= pHigh) {
    const q = p - 0.5;
    const r = q * q;
    return (
      ((((((a1 * r + a2) * r + a3) * r + a4) * r + a5) * r + a6) * q) /
      (((((b1 * r + b2) * r + b3) * r + b4) * r + b5) * r + 1)
    );
  }
  const q = Math.sqrt(-2 * Math.log(1 - p));
  return -(
    (((((c1 * q + c2) * q + c3) * q + c4) * q + c5) * q + c6) /
    ((((d1 * q + d2) * q + d3) * q + d4) * q + 1)
  );
}

/**
 * Fonction de perte normale standard : L(z) = φ(z) - z (1 - Φ(z)).
 */
export function fonctionPerteNormale(z: number): number {
  return pdfNormale(z) - z * (1 - cdfNormale(z));
}

export interface MetriqueSupplementaire {
  label: string;
  valeur: string;
  unite?: string;
}

export interface DecompositionCout {
  commande: number;
  possession: number;
  penurie: number;
  achat: number;
  totalGestion: number;
  totalComplet: number;
}

export interface FormuleModele {
  nom: string;
  expression: string;
}

/**
 * Contrat commun à tous les modèles mathématiques (`modeles/base.py`).
 */
export interface ModeleStock {
  id: ModeleId;
  numero: number;
  nom: string;
  nomCourt: string;
  description: string;
  fichierPython: string;
  formules: FormuleModele[];
  /** Indique si le coût est non différentiable par morceaux (ex: remises). */
  discontinu?: boolean;

  cout(
    D: number,
    S: number,
    H: number,
    Q: number,
    params: ParametresSpecifiques
  ): number;

  derivee_premiere(
    D: number,
    S: number,
    H: number,
    Q: number,
    params: ParametresSpecifiques
  ): number;

  derivee_seconde(
    D: number,
    S: number,
    H: number,
    Q: number,
    params: ParametresSpecifiques
  ): number;

  quantite_theorique(
    D: number,
    S: number,
    H: number,
    params: ParametresSpecifiques
  ): number;

  objectif(
    D: number,
    S: number,
    H: number,
    prix: number,
    prixVente: number,
    Q: number,
    mode: ModeObjectif,
    params: ParametresSpecifiques
  ): number;

  decomposition(
    D: number,
    S: number,
    H: number,
    prix: number,
    Q: number,
    params: ParametresSpecifiques
  ): DecompositionCout;

  metriquesSupplementaires(
    D: number,
    S: number,
    H: number,
    prix: number,
    Qstar: number,
    params: ParametresSpecifiques
  ): MetriqueSupplementaire[];

  validerParametres(
    D: number,
    S: number,
    H: number,
    params: ParametresSpecifiques
  ): string | null;
}

export function calculerObjectifCommun(
  coutGestion: number,
  D: number,
  prix: number,
  prixVente: number,
  mode: ModeObjectif,
  inclureAchatDansCout = false
): number {
  if (mode === 'min_cout_gestion') {
    return coutGestion;
  }
  const coutAchat = inclureAchatDansCout ? 0 : D * prix;
  if (mode === 'min_cout_total') {
    return coutGestion + coutAchat;
  }
  // max_marge : on minimise l'opposé de la marge annuelle pour garder une minimisation uniforme
  const marge = D * prixVente - (coutGestion + coutAchat);
  return -marge;
}
