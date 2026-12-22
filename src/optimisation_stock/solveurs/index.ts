import type { ParametresBase, ParametresSpecifiques, SolveurId } from '../config';
import type { ModeleStock } from '../modeles';
import { resoudreParDichotomie } from './dichotomie';
import { resoudreParGenetique } from './genetique';
import { resoudreParGradient } from './gradient';
import { resoudreParGrille } from './grid';
import type { OptionsSolveur, ResultatSolveur } from './types';

export function executerSolveur(
  id: SolveurId,
  modele: ModeleStock,
  base: ParametresBase,
  spec: ParametresSpecifiques,
  options: OptionsSolveur
): ResultatSolveur {
  switch (id) {
    case 'grid':
      return resoudreParGrille(modele, base, spec, options);
    case 'gradient':
      return resoudreParGradient(modele, base, spec, options);
    case 'dichotomie':
      return resoudreParDichotomie(modele, base, spec, options);
    case 'genetique':
      return resoudreParGenetique(modele, base, spec, options);
  }
}

export function executerTousLesSolveurs(
  modele: ModeleStock,
  base: ParametresBase,
  spec: ParametresSpecifiques,
  options: OptionsSolveur
): ResultatSolveur[] {
  return (['grid', 'gradient', 'dichotomie', 'genetique'] as SolveurId[]).map((id) =>
    executerSolveur(id, modele, base, spec, options)
  );
}

export { calculerBornesRecherche } from './types';
export type { OptionsSolveur, PointHistorique, ResultatSolveur } from './types';
