import type { ModeleId } from '../config';
import { modeleBackorder } from './backorder';
import type { ModeleStock } from './base';
import { modeleEOQ } from './eoq';
import { modeleEPQ } from './epq';
import { modelePointCommande } from './pointCommande';
import { modeleRemises } from './remises';
import { modeleStochastique } from './stochastique';

export const MODELES: Record<ModeleId, ModeleStock> = {
  eoq: modeleEOQ,
  backorder: modeleBackorder,
  epq: modeleEPQ,
  remises: modeleRemises,
  point_commande: modelePointCommande,
  stochastique: modeleStochastique,
};

export const LISTE_MODELES: ModeleStock[] = [
  modeleEOQ,
  modeleBackorder,
  modeleEPQ,
  modeleRemises,
  modelePointCommande,
  modeleStochastique,
];

export type { ModeleStock, DecompositionCout, MetriqueSupplementaire } from './base';
