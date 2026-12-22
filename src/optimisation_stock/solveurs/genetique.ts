import type { ParametresBase, ParametresSpecifiques } from '../config';
import type { ModeleStock } from '../modeles';
import {
  creerFonctionsModele,
  maintenantMs,
  type OptionsSolveur,
  type PointHistorique,
  type ResultatSolveur,
} from './types';

function createRng(seed = 42026) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Solveur par algorithme génétique élitiste (`solveurs/genetique.py`).
 * Sans dérivée : sélection par tournoi, croisement arithmétique, mutation gaussienne amortie.
 */
export function resoudreParGenetique(
  modele: ModeleStock,
  base: ParametresBase,
  spec: ParametresSpecifiques,
  options: OptionsSolveur
): ResultatSolveur {
  const t0 = maintenantMs();
  const { f } = creerFonctionsModele(modele, base, spec);
  const rand = createRng(202604);

  const popSize = Math.max(12, Math.floor(options.genetiquePopulation));
  const generations = Math.max(10, Math.floor(options.genetiqueGenerations));
  const mutRate = Math.min(Math.max(options.genetiqueMutation, 0.01), 0.8);
  const span = options.qMax - options.qMin;

  let pop: number[] = Array.from(
    { length: popSize },
    () => options.qMin + rand() * span
  );
  let evaluations = 0;

  let meilleurQ = pop[0];
  let meilleurF = Number.POSITIVE_INFINITY;
  const historique: PointHistorique[] = [];

  for (let gen = 0; gen < generations; gen++) {
    const scores = pop.map((q) => {
      evaluations++;
      return { q, f: f(q) };
    });
    scores.sort((a, b) => a.f - b.f);

    if (scores[0].f < meilleurF) {
      meilleurF = scores[0].f;
      meilleurQ = scores[0].q;
    }
    historique.push({ iteration: gen + 1, Q: meilleurQ, objectif: meilleurF });

    // Élitisme (conserve les 2 meilleurs)
    const nouvellePop: number[] = [scores[0].q, scores[1].q];
    const ecartMutation = span * 0.14 * Math.pow(0.92, gen);

    const tournoi = () => {
      const i1 = Math.floor(rand() * popSize);
      const i2 = Math.floor(rand() * popSize);
      const i3 = Math.floor(rand() * popSize);
      const c = [scores[i1], scores[i2], scores[i3]].sort((a, b) => a.f - b.f);
      return c[0].q;
    };

    while (nouvellePop.length < popSize) {
      const p1 = tournoi();
      const p2 = tournoi();
      const alpha = rand();
      let enfant = alpha * p1 + (1 - alpha) * p2;
      if (rand() < mutRate) {
        const gauss = (rand() + rand() + rand() - 1.5) * 2;
        enfant += gauss * ecartMutation;
      }
      enfant = Math.min(Math.max(enfant, options.qMin), options.qMax);
      nouvellePop.push(enfant);
    }

    pop = nouvellePop;
  }

  return {
    id: 'genetique',
    nom: 'Algorithme génétique',
    fichierPython: 'solveurs/genetique.py',
    qOptimal: meilleurQ,
    objectifOptimal: meilleurF,
    coutGestion: modele.cout(base.D, base.S, base.H, meilleurQ, spec),
    iterations: generations,
    evaluations,
    tempsMs: Math.max(0.01, maintenantMs() - t0),
    converge: true,
    note: `Élitisme (top 2), tournoi k=3, ${popSize} individus × ${generations} générations.`,
    historique,
  };
}
