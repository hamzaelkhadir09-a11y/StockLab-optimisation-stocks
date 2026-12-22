import type { ParametresBase, ParametresSpecifiques, SolveurId } from '../config';
import type { ModeleStock } from '../modeles';

export interface PointHistorique {
  iteration: number;
  Q: number;
  objectif: number;
  gradient?: number;
}

export interface ResultatSolveur {
  id: SolveurId;
  nom: string;
  fichierPython: string;
  qOptimal: number;
  objectifOptimal: number;
  coutGestion: number;
  iterations: number;
  evaluations: number;
  tempsMs: number;
  converge: boolean;
  note?: string;
  historique: PointHistorique[];
}

export interface OptionsSolveur {
  qMin: number;
  qMax: number;
  gridPoints: number;
  gradientLr: number;
  gradientMaxIter: number;
  gradientTol: number;
  dichotomieTol: number;
  dichotomieMaxIter: number;
  genetiquePopulation: number;
  genetiqueGenerations: number;
  genetiqueMutation: number;
}

export function calculerBornesRecherche(
  qTheorique: number,
  params: ParametresSpecifiques,
  modele: ModeleStock
): { qMin: number; qMax: number } {
  let maxBase = Math.max(qTheorique * 3.2, 200);
  if (modele.id === 'remises' && params.paliers.length > 0) {
    const maxPalier = Math.max(...params.paliers.map((p) => p.min_q));
    maxBase = Math.max(maxBase, maxPalier * 1.45);
  }
  const qMin = Math.max(5, Math.min(qTheorique * 0.12, 40));
  return { qMin, qMax: Math.ceil(maxBase) };
}

export function maintenantMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

export type FonctionObjectif = (Q: number) => number;
export type FonctionDerivee = (Q: number) => number;

export function creerFonctionsModele(
  modele: ModeleStock,
  base: ParametresBase,
  spec: ParametresSpecifiques
): { f: FonctionObjectif; df: FonctionDerivee } {
  return {
    f: (Q: number) =>
      modele.objectif(base.D, base.S, base.H, base.prix, base.prix_vente, Q, base.mode, spec),
    df: (Q: number) => modele.derivee_premiere(base.D, base.S, base.H, Q, spec),
  };
}
