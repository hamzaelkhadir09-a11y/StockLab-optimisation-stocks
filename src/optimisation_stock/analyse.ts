import type { ParametresBase, ParametresSpecifiques } from './config';
import type { DecompositionCout, MetriqueSupplementaire, ModeleStock } from './modeles';
import {
  calculerBornesRecherche,
  executerTousLesSolveurs,
  type OptionsSolveur,
  type ResultatSolveur,
} from './solveurs';

export interface SyntheseModele {
  qTheorique: number;
  coutMinimum: number;
  deriveeEnQStar: number;
  deriveeSecondeEnQStar: number;
  nombreCommandesAn: number;
  cycleJours: number;
  decomposition: DecompositionCout;
  metriquesSpecifiques: MetriqueSupplementaire[];
  erreurValidation: string | null;
}

export interface PointCourbe {
  Q: number;
  cout: number;
  commande: number;
  possession: number;
  penurie: number;
  achat: number;
  derivee1: number;
  derivee2: number;
}

export function analyserModele(
  modele: ModeleStock,
  base: ParametresBase,
  spec: ParametresSpecifiques
): SyntheseModele {
  const erreurValidation = modele.validerParametres(base.D, base.S, base.H, spec);
  const qTheorique = modele.quantite_theorique(base.D, base.S, base.H, spec);
  const coutMinimum = modele.cout(base.D, base.S, base.H, qTheorique, spec);
  const deriveeEnQStar = modele.derivee_premiere(base.D, base.S, base.H, qTheorique, spec);
  const deriveeSecondeEnQStar = modele.derivee_seconde(base.D, base.S, base.H, qTheorique, spec);
  const decomposition = modele.decomposition(base.D, base.S, base.H, base.prix, qTheorique, spec);
  const metriquesSpecifiques = modele.metriquesSupplementaires(
    base.D,
    base.S,
    base.H,
    base.prix,
    qTheorique,
    spec
  );

  return {
    qTheorique,
    coutMinimum,
    deriveeEnQStar,
    deriveeSecondeEnQStar,
    nombreCommandesAn: base.D / Math.max(qTheorique, 1e-6),
    cycleJours: (qTheorique / Math.max(base.D, 1e-6)) * spec.jours_par_an,
    decomposition,
    metriquesSpecifiques,
    erreurValidation,
  };
}

export function echantillonnerCourbes(
  modele: ModeleStock,
  base: ParametresBase,
  spec: ParametresSpecifiques,
  qMin: number,
  qMax: number,
  points = 180
): PointCourbe[] {
  const data: PointCourbe[] = [];
  const pas = (qMax - qMin) / (points - 1);
  for (let i = 0; i < points; i++) {
    const Q = qMin + i * pas;
    const d = modele.decomposition(base.D, base.S, base.H, base.prix, Q, spec);
    data.push({
      Q,
      cout: modele.cout(base.D, base.S, base.H, Q, spec),
      commande: d.commande,
      possession: d.possession,
      penurie: d.penurie,
      achat: d.achat,
      derivee1: modele.derivee_premiere(base.D, base.S, base.H, Q, spec),
      derivee2: modele.derivee_seconde(base.D, base.S, base.H, Q, spec),
    });
  }
  return data;
}

export interface PointBenchmark {
  resultat: ResultatSolveur;
  ecartQAbs: number;
  ecartQPct: number;
  ecartCoutPct: number;
}

export function comparerSolveurs(
  modele: ModeleStock,
  base: ParametresBase,
  spec: ParametresSpecifiques,
  paramsSolveurs: Omit<OptionsSolveur, 'qMin' | 'qMax'>
): {
  qTheorique: number;
  coutTheorique: number;
  qMin: number;
  qMax: number;
  resultats: PointBenchmark[];
} {
  const qTheorique = modele.quantite_theorique(base.D, base.S, base.H, spec);
  const coutTheorique = modele.cout(base.D, base.S, base.H, qTheorique, spec);
  const { qMin, qMax } = calculerBornesRecherche(qTheorique, spec, modele);
  const options: OptionsSolveur = { ...paramsSolveurs, qMin, qMax };
  const bruts = executerTousLesSolveurs(modele, base, spec, options);

  const resultats: PointBenchmark[] = bruts.map((r) => {
    const ecartQAbs = Math.abs(r.qOptimal - qTheorique);
    const ecartQPct = (ecartQAbs / Math.max(qTheorique, 1e-9)) * 100;
    const ecartCoutPct =
      (Math.abs(r.coutGestion - coutTheorique) / Math.max(Math.abs(coutTheorique), 1e-9)) * 100;
    return { resultat: r, ecartQAbs, ecartQPct, ecartCoutPct };
  });

  return { qTheorique, coutTheorique, qMin, qMax, resultats };
}

export function deriveeFiniePremiere(
  modele: ModeleStock,
  base: ParametresBase,
  spec: ParametresSpecifiques,
  Q: number,
  h = 1e-3
): number {
  const cp = modele.cout(base.D, base.S, base.H, Q + h, spec);
  const cm = modele.cout(base.D, base.S, base.H, Q - h, spec);
  return (cp - cm) / (2 * h);
}

export function deriveeFinieSeconde(
  modele: ModeleStock,
  base: ParametresBase,
  spec: ParametresSpecifiques,
  Q: number,
  h = 1e-2
): number {
  const cp = modele.cout(base.D, base.S, base.H, Q + h, spec);
  const c0 = modele.cout(base.D, base.S, base.H, Q, spec);
  const cm = modele.cout(base.D, base.S, base.H, Q - h, spec);
  return (cp - 2 * c0 + cm) / (h * h);
}
