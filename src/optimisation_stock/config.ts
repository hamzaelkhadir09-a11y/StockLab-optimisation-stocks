export type ModeObjectif = 'min_cout_gestion' | 'min_cout_total' | 'max_marge';

export type ModeleId =
  | 'eoq'
  | 'backorder'
  | 'epq'
  | 'remises'
  | 'point_commande'
  | 'stochastique';

export type SolveurId = 'grid' | 'gradient' | 'dichotomie' | 'genetique';

export interface PalierRemise {
  min_q: number;
  prix: number;
}

export interface ParametresBase {
  D: number; // Demande annuelle (unités/an)
  S: number; // Coût de passation par commande (€)
  H: number; // Coût de possession annuel (€/unité/an)
  prix: number; // Prix d'achat unitaire (€/unité)
  prix_vente: number; // Prix de vente unitaire (€/unité) pour mode max_marge
  mode: ModeObjectif;
}

export interface ParametresSpecifiques {
  // Backorder
  cout_rupture: number;
  // EPQ
  taux_production: number;
  // Remises quantitatives
  paliers: PalierRemise[];
  taux_possession_pct: number; // ex: 22% du prix unitaire si h_proportionnel est vrai
  h_proportionnel: boolean;
  // Point de commande & Stochastique
  L_delai_jours: number;
  jours_par_an: number;
  sigma_jour: number;
  niveau_service: number; // ex: 0.95
  // Stochastique
  cout_penurie_unite: number;
  z_optimal_auto: boolean;
}

export interface ConfigDefaut {
  base: ParametresBase;
  specifiques: ParametresSpecifiques;
  solveurs: {
    gridPoints: number;
    gradientLr: number;
    gradientMaxIter: number;
    gradientTol: number;
    dichotomieTol: number;
    dichotomieMaxIter: number;
    genetiquePopulation: number;
    genetiqueGenerations: number;
    genetiqueMutation: number;
  };
}

export const CONFIG_DEFAUT: ConfigDefaut = {
  base: {
    D: 1200,
    S: 180,
    H: 8.5,
    prix: 45,
    prix_vente: 72,
    mode: 'min_cout_gestion',
  },
  specifiques: {
    cout_rupture: 22,
    taux_production: 2600,
    paliers: [
      { min_q: 1, prix: 45.0 },
      { min_q: 250, prix: 43.2 },
      { min_q: 500, prix: 41.5 },
      { min_q: 900, prix: 40.4 },
    ],
    taux_possession_pct: 20,
    h_proportionnel: true,
    L_delai_jours: 10,
    jours_par_an: 365,
    sigma_jour: 2.4,
    niveau_service: 0.95,
    cout_penurie_unite: 18,
    z_optimal_auto: true,
  },
  solveurs: {
    gridPoints: 400,
    gradientLr: 120,
    gradientMaxIter: 180,
    gradientTol: 1e-4,
    dichotomieTol: 1e-4,
    dichotomieMaxIter: 80,
    genetiquePopulation: 48,
    genetiqueGenerations: 55,
    genetiqueMutation: 0.16,
  },
};

export interface ArticleStock {
  id: string;
  code: string;
  designation: string;
  categorie: string;
  D: number;
  S: number;
  H: number;
  prix: number;
  L_delai_jours: number;
  sigma_jour: number;
}

export const ARTICLES_INITIAUX: ArticleStock[] = [
  {
    id: 'art-1',
    code: 'ROU-6205',
    designation: 'Roulement à billes 6205-2RS',
    categorie: 'Mécanique',
    D: 1200,
    S: 180,
    H: 8.5,
    prix: 45.0,
    L_delai_jours: 10,
    sigma_jour: 2.4,
  },
  {
    id: 'art-2',
    code: 'CAP-PT100',
    designation: 'Sonde thermique industrielle PT100',
    categorie: 'Capteurs',
    D: 640,
    S: 240,
    H: 14.0,
    prix: 68.5,
    L_delai_jours: 14,
    sigma_jour: 1.6,
  },
  {
    id: 'art-3',
    code: 'JOI-NBR42',
    designation: 'Joint torique nitrile Ø42 mm',
    categorie: 'Étanchéité',
    D: 4800,
    S: 95,
    H: 1.4,
    prix: 6.2,
    L_delai_jours: 7,
    sigma_jour: 6.5,
  },
  {
    id: 'art-4',
    code: 'MOT-15KW',
    designation: 'Moteur asynchrone triphasé 1,5 kW',
    categorie: 'Électrique',
    D: 210,
    S: 420,
    H: 38.0,
    prix: 295.0,
    L_delai_jours: 21,
    sigma_jour: 0.7,
  },
  {
    id: 'art-5',
    code: 'FIL-HYD10',
    designation: 'Cartouche filtrante hydraulique 10 µm',
    categorie: 'Hydraulique',
    D: 1850,
    S: 130,
    H: 5.2,
    prix: 28.0,
    L_delai_jours: 9,
    sigma_jour: 3.1,
  },
  {
    id: 'art-6',
    code: 'CAR-ALU60',
    designation: 'Profilé aluminium anodisé 60×60',
    categorie: 'Structure',
    D: 920,
    S: 210,
    H: 11.5,
    prix: 54.0,
    L_delai_jours: 12,
    sigma_jour: 2.0,
  },
];
