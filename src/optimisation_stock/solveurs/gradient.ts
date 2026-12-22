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
 * Solveur par descente de gradient projetée (`solveurs/gradient.py`).
 * Utilise `objectif` et `derivee_premiere` avec pas adaptatif (backtracking Armijo).
 */
export function resoudreParGradient(
  modele: ModeleStock,
  base: ParametresBase,
  spec: ParametresSpecifiques,
  options: OptionsSolveur
): ResultatSolveur {
  const t0 = maintenantMs();
  const { f, df } = creerFonctionsModele(modele, base, spec);

  // Démarrage décalé pour visualiser clairement la trajectoire de convergence
  let q = options.qMin + 0.16 * (options.qMax - options.qMin);
  let fVal = f(q);
  let evaluations = 1;
  let converge = false;
  let lr = Math.max(1, options.gradientLr);

  const historique: PointHistorique[] = [
    { iteration: 0, Q: q, objectif: fVal, gradient: df(q) },
  ];

  let iter = 0;
  for (iter = 1; iter <= options.gradientMaxIter; iter++) {
    const grad = df(q);
    evaluations++;

    if (Math.abs(grad) < options.gradientTol) {
      converge = true;
      break;
    }

    // Backtracking pour éviter les oscillations dues à la forte courbure en petit Q
    let step = lr;
    let qNext = q;
    let fNext = fVal;
    const maxStep = 0.25 * (options.qMax - options.qMin);
    let delta = grad * step;
    if (Math.abs(delta) > maxStep) {
      step = maxStep / Math.abs(grad);
    }

    for (let bt = 0; bt < 16; bt++) {
      qNext = Math.min(Math.max(q - step * grad, options.qMin), options.qMax);
      fNext = f(qNext);
      evaluations++;
      if (fNext <= fVal) {
        break;
      }
      step *= 0.5;
    }

    const deplacement = Math.abs(qNext - q);
    q = qNext;
    fVal = fNext;
    // Légère adaptation du taux
    if (deplacement > 1e-6) {
      lr = Math.min(options.gradientLr * 4, Math.max(step * 1.15, 1));
    }

    historique.push({ iteration: iter, Q: q, objectif: fVal, gradient: grad });

    if (deplacement < options.gradientTol) {
      converge = true;
      break;
    }
  }

  return {
    id: 'gradient',
    nom: 'Descente de gradient',
    fichierPython: 'solveurs/gradient.py',
    qOptimal: q,
    objectifOptimal: fVal,
    coutGestion: modele.cout(base.D, base.S, base.H, q, spec),
    iterations: Math.min(iter, options.gradientMaxIter),
    evaluations,
    tempsMs: Math.max(0.01, maintenantMs() - t0),
    converge,
    note: modele.discontinu
      ? 'Minimum local possible : la fonction présente des discontinuités de prix.'
      : converge
        ? 'Convergence par pas adaptatif sur la dérivée analytique.'
        : 'Nombre maximal d’itérations atteint ; essayez d’ajuster le pas.',
    historique,
  };
}
