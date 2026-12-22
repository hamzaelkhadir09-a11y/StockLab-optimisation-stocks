import type { ParametresBase, ParametresSpecifiques } from '../config';
import type { ModeleStock } from '../modeles';
import {
  creerFonctionsModele,
  maintenantMs,
  type OptionsSolveur,
  type PointHistorique,
  type ResultatSolveur,
} from './types';

/**
 * Solveur par dichotomie sur la dérivée première (`solveurs/dichotomie.py`).
 * Cherche la racine C'(Q*) = 0 lorsque C'(a) < 0 < C'(b).
 */
export function resoudreParDichotomie(
  modele: ModeleStock,
  base: ParametresBase,
  spec: ParametresSpecifiques,
  options: OptionsSolveur
): ResultatSolveur {
  const t0 = maintenantMs();
  const { f, df } = creerFonctionsModele(modele, base, spec);

  let a = options.qMin;
  let b = options.qMax;
  let ga = df(a);
  let gb = df(b);
  let evaluations = 2;

  // Élargissement automatique de l'intervalle si nécessaire
  let expand = 0;
  while (ga > 0 && a > 1e-2 && expand < 10) {
    a *= 0.5;
    ga = df(a);
    evaluations++;
    expand++;
  }
  expand = 0;
  while (gb < 0 && expand < 12) {
    b *= 1.8;
    gb = df(b);
    evaluations++;
    expand++;
  }

  let milieu = 0.5 * (a + b);
  let fMilieu = f(milieu);
  const historique: PointHistorique[] = [
    { iteration: 0, Q: milieu, objectif: fMilieu, gradient: df(milieu) },
  ];

  let converge = false;
  let iter = 0;
  for (iter = 1; iter <= options.dichotomieMaxIter; iter++) {
    milieu = 0.5 * (a + b);
    const gm = df(milieu);
    fMilieu = f(milieu);
    evaluations += 2;
    historique.push({ iteration: iter, Q: milieu, objectif: fMilieu, gradient: gm });

    if (Math.abs(gm) < options.dichotomieTol || Math.abs(b - a) < options.dichotomieTol) {
      converge = true;
      break;
    }

    if (gm < 0) {
      a = milieu;
    } else {
      b = milieu;
    }
  }

  return {
    id: 'dichotomie',
    nom: 'Dichotomie',
    fichierPython: 'solveurs/dichotomie.py',
    qOptimal: milieu,
    objectifOptimal: fMilieu,
    coutGestion: modele.cout(base.D, base.S, base.H, milieu, spec),
    iterations: Math.min(iter, options.dichotomieMaxIter),
    evaluations,
    tempsMs: Math.max(0.01, maintenantMs() - t0),
    converge,
    note: modele.discontinu
      ? 'Trouve le zéro intra-palier ; ne garantit pas le minimum global avec remises.'
      : 'Encadrement strict de la racine C\'(Q*) = 0.',
    historique,
  };
}
