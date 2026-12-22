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
 * Solveur par recherche sur grille uniforme (`solveurs/grid.py`).
 * Ne connaît que `objectif`. Robuste aux discontinuités (remises).
 */
export function resoudreParGrille(
  modele: ModeleStock,
  base: ParametresBase,
  spec: ParametresSpecifiques,
  options: OptionsSolveur
): ResultatSolveur {
  const t0 = maintenantMs();
  const { f } = creerFonctionsModele(modele, base, spec);
  const n = Math.max(20, Math.floor(options.gridPoints));
  const pas = (options.qMax - options.qMin) / (n - 1);

  let meilleurQ = options.qMin;
  let meilleurF = Number.POSITIVE_INFINITY;
  const historique: PointHistorique[] = [];
  const sampleStep = Math.max(1, Math.floor(n / 60));

  for (let i = 0; i < n; i++) {
    const q = options.qMin + i * pas;
    const val = f(q);
    if (val < meilleurF) {
      meilleurF = val;
      meilleurQ = q;
      historique.push({ iteration: i + 1, Q: meilleurQ, objectif: meilleurF });
    } else if (i % sampleStep === 0 && historique.length < 60) {
      historique.push({ iteration: i + 1, Q: meilleurQ, objectif: meilleurF });
    }
  }

  // Affinage local autour du meilleur point
  let finMin = Math.max(options.qMin, meilleurQ - pas);
  let finMax = Math.min(options.qMax, meilleurQ + pas);
  let evaluations = n;
  for (let k = 0; k < 2; k++) {
    const finPas = (finMax - finMin) / 40;
    for (let i = 0; i <= 40; i++) {
      const q = finMin + i * finPas;
      const val = f(q);
      evaluations++;
      if (val < meilleurF) {
        meilleurF = val;
        meilleurQ = q;
      }
    }
    finMin = Math.max(options.qMin, meilleurQ - finPas);
    finMax = Math.min(options.qMax, meilleurQ + finPas);
  }
  historique.push({ iteration: n + 1, Q: meilleurQ, objectif: meilleurF });

  return {
    id: 'grid',
    nom: 'Recherche par grille',
    fichierPython: 'solveurs/grid.py',
    qOptimal: meilleurQ,
    objectifOptimal: meilleurF,
    coutGestion: modele.cout(base.D, base.S, base.H, meilleurQ, spec),
    iterations: n,
    evaluations,
    tempsMs: Math.max(0.01, maintenantMs() - t0),
    converge: true,
    note: modele.discontinu
      ? 'Explore tous les paliers tarifaires sans être bloqué par les sauts.'
      : 'Balayage uniforme puis affinage local ×2.',
    historique,
  };
}
