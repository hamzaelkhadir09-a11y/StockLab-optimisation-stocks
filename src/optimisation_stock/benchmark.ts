/**
 * Benchmark reproductible des notebooks `maximisation.ipynb` et `minimisation.ipynb`.
 *
 * Le protocole est conservé tel quel : 10 000 produits générés de façon déterministe
 * (graine 42), trois solveurs par famille, split train/test 80/20, précision
 * (erreur < 1 %), temps d'exécution et matrices de confusion.
 */

export type FamilleBenchmark = 'minimisation' | 'maximisation';
export type SolveurBenchmarkId = 'grid' | 'gradient' | 'dichotomie' | 'genetique';

export interface ProduitBenchmark {
  id: number;
  produit: string;
  D: number;
  S: number;
  H: number;
  prix: number;
  L_delai_jours: number;
}

export interface ResultatAlgoBenchmark {
  id: SolveurBenchmarkId;
  nom: string;
  Q: number;
  objectif: number;
  erreurPct: number;
  tempsMs: number;
}

export interface LigneBenchmark {
  famille: FamilleBenchmark;
  produit: ProduitBenchmark;
  Q_theorique: number;
  objectifTheorique: number;
  algorithmes: ResultatAlgoBenchmark[];
  meilleur: SolveurBenchmarkId;
}

export interface MetriqueAlgoBenchmark {
  id: SolveurBenchmarkId;
  nom: string;
  accuracyTrain: number;
  accuracyTest: number;
  erreurMoyTest: number;
  objectifMoyenTest: number;
  tempsMoyMs: number;
}

export interface MatriceBinaire {
  id: SolveurBenchmarkId;
  nom: string;
  vraisNegatifs: number;
  fauxPositifs: number;
  fauxNegatifs: number;
  vraisPositifs: number;
  accuracy: number;
}

export interface MatriceGlobale {
  labels: SolveurBenchmarkId[];
  valeurs: number[][];
}

export interface SyntheseFamilleBenchmark {
  famille: FamilleBenchmark;
  nbTrain: number;
  nbTest: number;
  algorithmes: MetriqueAlgoBenchmark[];
  matricesBinaires: MatriceBinaire[];
  matriceGlobale: MatriceGlobale;
  plusRapide: SolveurBenchmarkId;
  meilleurMajoritaire: SolveurBenchmarkId;
  train: LigneBenchmark[];
  test: LigneBenchmark[];
  lignes: LigneBenchmark[];
}

export interface ResultatBenchmark {
  nbProduits: number;
  dureeMs: number;
  familles: Record<FamilleBenchmark, SyntheseFamilleBenchmark>;
}

export const ALGOS_PAR_FAMILLE: Record<FamilleBenchmark, SolveurBenchmarkId[]> = {
  minimisation: ['grid', 'gradient', 'dichotomie'],
  maximisation: ['grid', 'gradient', 'genetique'],
};

export const LIBELLES_FAMILLE: Record<FamilleBenchmark, string> = {
  minimisation: 'Minimisation du coût',
  maximisation: 'Maximisation du profit',
};

export function nomAlgo(id: SolveurBenchmarkId, famille: FamilleBenchmark): string {
  if (id === 'grid') return 'Grid Search';
  if (id === 'gradient') return famille === 'minimisation' ? 'Gradient Descent' : 'Gradient Ascent';
  if (id === 'dichotomie') return 'Dichotomie';
  return famille === 'minimisation' ? 'Génétique' : 'Génétique';
}

/** Générateur pseudo-aléatoire déterministe (mulberry32), équivalent à random.seed(). */
function creerRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PREFIXES = [
  'Cannelle', 'Amandes', 'Eau Gazeuse', 'Croissant', 'Farine', 'Raisins Secs',
  'Sel de Mer', 'Bouillon', 'Romarin', 'Quinoa', 'Abricots Secs', 'Sucre',
  'Café', 'Thé', 'Huile', 'Lait', 'Riz', 'Pâtes', 'Tomates', 'Poivre',
];
const MARQUES = [
  'Lu', 'Aicha', 'Toudja', 'Kiri', 'Oulmès', 'Barilla', 'Knorr', 'Bimo',
  'Nestlé', 'Cévital', 'Danone', 'Derby',
];
const CONDITIONNEMENTS = ['500 g', '1 kg', '2 kg', '750 ml', '1 L', '3 kg', '200 ml', '500 ml'];

/** Génère `nb` produits uniques avec la graine 42 (jeu synthétique des notebooks). */
export function genererProduitsBenchmark(nb = 10000, seed = 42): ProduitBenchmark[] {
  const rand = creerRng(seed);
  const produits: ProduitBenchmark[] = [];
  for (let i = 0; i < nb; i++) {
    const prefix = PREFIXES[Math.floor(rand() * PREFIXES.length)];
    const marque = MARQUES[Math.floor(rand() * MARQUES.length)];
    const format = CONDITIONNEMENTS[Math.floor(rand() * CONDITIONNEMENTS.length)];
    produits.push({
      id: i,
      produit: `${prefix} ${marque} ${format} #${i + 1}`,
      D: 500 + Math.floor(rand() * 9501),
      S: 25 + Math.floor(rand() * 101),
      H: Math.round((1 + rand() * 6) * 100) / 100,
      prix: Math.round((5 + rand() * 40) * 100) / 100,
      L_delai_jours: 3 + Math.floor(rand() * 25),
    });
  }
  return produits;
}

/** Cout annuel de gestion EOQ : (D/Q)·S + (Q/2)·H. */
export function coutBenchmark(D: number, S: number, H: number, Q: number): number {
  return (D / Q) * S + (Q / 2) * H;
}

/** Profit annuel : D·prix − cout de gestion. */
export function profitBenchmark(D: number, S: number, H: number, prix: number, Q: number): number {
  return D * prix - coutBenchmark(D, S, H, Q);
}

/** Dérivée première du cout : −D·S/Q² + H/2. */
export function deriveeBenchmark(D: number, S: number, H: number, Q: number): number {
  return (-D * S) / (Q * Q) + H / 2;
}

function erreurRelative(Q: number, Qtheo: number): number {
  return (Math.abs(Q - Qtheo) / Math.max(Qtheo, 1e-9)) * 100;
}

function maintenant(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function resoudreMinimisation(p: ProduitBenchmark, Qtheo: number): ResultatAlgoBenchmark[] {
  const { D, S, H } = p;
  const famille: FamilleBenchmark = 'minimisation';

  // 1. Grid Search : Q = 1..2000, cout minimal.
  let t0 = maintenant();
  let meilleureQ = 1;
  let meilleurC = Number.POSITIVE_INFINITY;
  for (let Q = 1; Q <= 2000; Q++) {
    const c = coutBenchmark(D, S, H, Q);
    if (c < meilleurC) {
      meilleurC = c;
      meilleureQ = Q;
    }
  }
  const grid: ResultatAlgoBenchmark = {
    id: 'grid',
    nom: nomAlgo('grid', famille),
    Q: meilleureQ,
    objectif: meilleurC,
    erreurPct: erreurRelative(meilleureQ, Qtheo),
    tempsMs: maintenant() - t0,
  };

  // 2. Gradient Descent : pas adaptatif 0,001·Q²/(D·S), 2000 itérations, Q0 = 10.
  t0 = maintenant();
  let qg = 10;
  for (let i = 0; i < 2000; i++) {
    const grad = deriveeBenchmark(D, S, H, qg);
    const lr = (0.001 * qg * qg) / (D * S);
    const limite = 0.1 * qg;
    let pas = lr * grad;
    if (pas > limite) pas = limite;
    if (pas < -limite) pas = -limite;
    qg -= pas;
    if (qg <= 1) {
      qg = 1;
      break;
    }
  }
  const gradient: ResultatAlgoBenchmark = {
    id: 'gradient',
    nom: nomAlgo('gradient', famille),
    Q: qg,
    objectif: coutBenchmark(D, S, H, qg),
    erreurPct: erreurRelative(qg, Qtheo),
    tempsMs: maintenant() - t0,
  };

  // 3. Dichotomie : 50 itérations sur [1, 2000] avec le signe de C'(Q).
  t0 = maintenant();
  let a = 1;
  let b = 2000;
  for (let i = 0; i < 50; i++) {
    const mid = (a + b) / 2;
    if (deriveeBenchmark(D, S, H, mid) > 0) b = mid;
    else a = mid;
  }
  const qd = (a + b) / 2;
  const dichotomie: ResultatAlgoBenchmark = {
    id: 'dichotomie',
    nom: nomAlgo('dichotomie', famille),
    Q: qd,
    objectif: coutBenchmark(D, S, H, qd),
    erreurPct: erreurRelative(qd, Qtheo),
    tempsMs: maintenant() - t0,
  };

  return [grid, gradient, dichotomie];
}

function resoudreMaximisation(p: ProduitBenchmark, Qtheo: number): ResultatAlgoBenchmark[] {
  const { D, S, H, prix } = p;
  const famille: FamilleBenchmark = 'maximisation';

  // 1. Grid Search : Q = 1..2000, profit maximal.
  let t0 = maintenant();
  let meilleureQ = 1;
  let meilleurP = Number.NEGATIVE_INFINITY;
  for (let Q = 1; Q <= 2000; Q++) {
    const profit = profitBenchmark(D, S, H, prix, Q);
    if (profit > meilleurP) {
      meilleurP = profit;
      meilleureQ = Q;
    }
  }
  const grid: ResultatAlgoBenchmark = {
    id: 'grid',
    nom: nomAlgo('grid', famille),
    Q: meilleureQ,
    objectif: meilleurP,
    erreurPct: erreurRelative(meilleureQ, Qtheo),
    tempsMs: maintenant() - t0,
  };

  // 2. Gradient Ascent : même pas adaptatif, mais on suit −C'(Q), Q0 = 10.
  t0 = maintenant();
  let qg = 10;
  for (let i = 0; i < 2000; i++) {
    const grad = -deriveeBenchmark(D, S, H, qg);
    const lr = (0.001 * qg * qg) / (D * S);
    const limite = 0.1 * qg;
    let pas = lr * grad;
    if (pas > limite) pas = limite;
    if (pas < -limite) pas = -limite;
    qg += pas;
    if (qg <= 1) {
      qg = 1;
      break;
    }
  }
  const gradient: ResultatAlgoBenchmark = {
    id: 'gradient',
    nom: nomAlgo('gradient', famille),
    Q: qg,
    objectif: profitBenchmark(D, S, H, prix, qg),
    erreurPct: erreurRelative(qg, Qtheo),
    tempsMs: maintenant() - t0,
  };

  // 3. Génétique : 30 individus, 30 générations, élitisme top 10, mutation 10 %.
  t0 = maintenant();
  const rand = creerRng(42 + p.id);
  let population = Array.from({ length: 30 }, () => 1 + Math.floor(rand() * 2000));
  for (let gen = 0; gen < 30; gen++) {
    const scores = population.map((q) => ({ q, profit: profitBenchmark(D, S, H, prix, q) }));
    scores.sort((s1, s2) => s2.profit - s1.profit);
    population = scores.slice(0, 10).map((s) => s.q);
    const nouvellePopulation = population.slice();
    while (nouvellePopulation.length < 30) {
      const p1 = population[Math.floor(rand() * population.length)];
      const p2 = population[Math.floor(rand() * population.length)];
      let enfant = Math.floor((p1 + p2) / 2);
      if (rand() < 0.1) enfant += Math.floor(rand() * 41) - 20;
      enfant = Math.max(1, Math.min(2000, enfant));
      nouvellePopulation.push(enfant);
    }
    population = nouvellePopulation;
  }
  let meilleureQGen = population[0];
  let meilleurPGen = Number.NEGATIVE_INFINITY;
  for (const q of population) {
    const profit = profitBenchmark(D, S, H, prix, q);
    if (profit > meilleurPGen) {
      meilleurPGen = profit;
      meilleureQGen = q;
    }
  }
  const genetique: ResultatAlgoBenchmark = {
    id: 'genetique',
    nom: nomAlgo('genetique', famille),
    Q: meilleureQGen,
    objectif: meilleurPGen,
    erreurPct: erreurRelative(meilleureQGen, Qtheo),
    tempsMs: maintenant() - t0,
  };

  return [grid, gradient, genetique];
}

function partitionTrainTest(nb: number): { train: number[]; test: number[] } {
  const rand = creerRng(42);
  const indices = Array.from({ length: nb }, (_, i) => i);
  for (let i = nb - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  const nbTest = Math.round(nb * 0.2);
  return { test: indices.slice(0, nbTest), train: indices.slice(nbTest) };
}

function moyenne(valeurs: number[]): number {
  return valeurs.length === 0 ? 0 : valeurs.reduce((s, v) => s + v, 0) / valeurs.length;
}

function synthetiserFamille(
  famille: FamilleBenchmark,
  lignes: LigneBenchmark[],
  train: LigneBenchmark[],
  test: LigneBenchmark[]
): SyntheseFamilleBenchmark {
  const ids = ALGOS_PAR_FAMILLE[famille];
  const algoDe = (ligne: LigneBenchmark, id: SolveurBenchmarkId) =>
    ligne.algorithmes.find((a) => a.id === id)!;

  const algorithmes: MetriqueAlgoBenchmark[] = ids.map((id) => {
    const accuracyTrain = (train.filter((l) => algoDe(l, id).erreurPct < 1).length / Math.max(train.length, 1)) * 100;
    const accuracyTest = (test.filter((l) => algoDe(l, id).erreurPct < 1).length / Math.max(test.length, 1)) * 100;
    return {
      id,
      nom: nomAlgo(id, famille),
      accuracyTrain,
      accuracyTest,
      erreurMoyTest: moyenne(test.map((l) => algoDe(l, id).erreurPct)),
      objectifMoyenTest: moyenne(test.map((l) => algoDe(l, id).objectif)),
      tempsMoyMs: moyenne(lignes.map((l) => algoDe(l, id).tempsMs)),
    };
  });

  const matricesBinaires: MatriceBinaire[] = ids.map((id) => {
    let vraisNegatifs = 0;
    let fauxPositifs = 0;
    let fauxNegatifs = 0;
    let vraisPositifs = 0;
    for (const ligne of test) {
      const reel = ligne.meilleur === id ? 1 : 0;
      const predit = algoDe(ligne, id).erreurPct < 1 ? 1 : 0;
      if (reel === 1 && predit === 1) vraisPositifs++;
      else if (reel === 1 && predit === 0) fauxNegatifs++;
      else if (reel === 0 && predit === 1) fauxPositifs++;
      else vraisNegatifs++;
    }
    return {
      id,
      nom: nomAlgo(id, famille),
      vraisNegatifs,
      fauxPositifs,
      fauxNegatifs,
      vraisPositifs,
      accuracy: ((vraisPositifs + vraisNegatifs) / Math.max(test.length, 1)) * 100,
    };
  });

  const valeurs = ids.map(() => ids.map(() => 0));
  for (const ligne of test) {
    const reel = ids.indexOf(ligne.meilleur);
    let predit = 0;
    for (let i = 1; i < ids.length; i++) {
      if (algoDe(ligne, ids[i]).erreurPct < algoDe(ligne, ids[predit]).erreurPct) predit = i;
    }
    if (reel >= 0) valeurs[reel][predit]++;
  }

  const plusRapide = [...algorithmes].sort((x, y) => x.tempsMoyMs - y.tempsMoyMs)[0].id;
  const comptage = new Map<SolveurBenchmarkId, number>();
  for (const ligne of lignes) comptage.set(ligne.meilleur, (comptage.get(ligne.meilleur) ?? 0) + 1);
  const meilleurMajoritaire = [...comptage.entries()].sort((x, y) => y[1] - x[1])[0][0];

  return {
    famille,
    nbTrain: train.length,
    nbTest: test.length,
    algorithmes,
    matricesBinaires,
    matriceGlobale: { labels: ids, valeurs },
    plusRapide,
    meilleurMajoritaire,
    train,
    test,
    lignes,
  };
}

/** Exécute le benchmark complet ; `onProgression` permet d'afficher une barre d'avancement. */
export async function executerBenchmark(
  nbProduits = 10000,
  onProgression?: (traites: number, total: number) => void
): Promise<ResultatBenchmark> {
  const debut = maintenant();
  const produits = genererProduitsBenchmark(nbProduits);
  const minimisation: LigneBenchmark[] = [];
  const maximisation: LigneBenchmark[] = [];

  for (let i = 0; i < produits.length; i++) {
    const p = produits[i];
    const Qtheo = Math.sqrt((2 * p.D * p.S) / p.H);

    const algosMin = resoudreMinimisation(p, Qtheo);
    const algosMax = resoudreMaximisation(p, Qtheo);

    const meilleurDe = (algos: ResultatAlgoBenchmark[]) =>
      [...algos].sort((x, y) => x.erreurPct - y.erreurPct)[0].id;

    minimisation.push({
      famille: 'minimisation',
      produit: p,
      Q_theorique: Qtheo,
      objectifTheorique: coutBenchmark(p.D, p.S, p.H, Qtheo),
      algorithmes: algosMin,
      meilleur: meilleurDe(algosMin),
    });
    maximisation.push({
      famille: 'maximisation',
      produit: p,
      Q_theorique: Qtheo,
      objectifTheorique: profitBenchmark(p.D, p.S, p.H, p.prix, Qtheo),
      algorithmes: algosMax,
      meilleur: meilleurDe(algosMax),
    });

    if ((i + 1) % 200 === 0 || i === produits.length - 1) {
      onProgression?.(i + 1, produits.length);
      // Laisse l'interface respirer (affichage de la progression).
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
  }

  const { train: indicesTrain, test: indicesTest } = partitionTrainTest(nbProduits);
  const trainMin = indicesTrain.map((i) => minimisation[i]);
  const testMin = indicesTest.map((i) => minimisation[i]);
  const trainMax = indicesTrain.map((i) => maximisation[i]);
  const testMax = indicesTest.map((i) => maximisation[i]);

  return {
    nbProduits,
    dureeMs: maintenant() - debut,
    familles: {
      minimisation: synthetiserFamille('minimisation', minimisation, trainMin, testMin),
      maximisation: synthetiserFamille('maximisation', maximisation, trainMax, testMax),
    },
  };
}

function colonneAlgo(id: SolveurBenchmarkId): string {
  switch (id) {
    case 'grid': return 'Grid';
    case 'gradient': return 'Gradient';
    case 'dichotomie': return 'Dichotomie';
    case 'genetique': return 'Genetique';
  }
}

/** Export CSV reprenant les colonnes des notebooks (`resultats_3_modeles_10000.xlsx`, etc.). */
export function genererCSVBenchmark(resultat: ResultatBenchmark): string {
  const entetes = [
    'famille', 'produit', 'D', 'S', 'H', 'prix', 'Q_theorique', 'Meilleur_Algo',
  ];
  for (const famille of ['minimisation', 'maximisation'] as FamilleBenchmark[]) {
    for (const id of ALGOS_PAR_FAMILLE[famille]) {
      const c = colonneAlgo(id);
      entetes.push(`Q_${c}`, `Objectif_${c}`, `Erreur_${c}_pct`, `Temps_${c}_ms`);
    }
  }

  const lignes: string[] = [entetes.join(';')];
  for (const famille of ['minimisation', 'maximisation'] as FamilleBenchmark[]) {
    for (const l of resultat.familles[famille].lignes) {
      const cells = [
        famille,
        `"${l.produit.produit.replace(/"/g, '""')}"`,
        String(l.produit.D),
        String(l.produit.S),
        String(l.produit.H),
        String(l.produit.prix),
        l.Q_theorique.toFixed(2),
        nomAlgo(l.meilleur, famille),
      ];
      for (const id of ALGOS_PAR_FAMILLE[famille]) {
        const a = l.algorithmes.find((x) => x.id === id)!;
        cells.push(
          a.Q.toFixed(2),
          a.objectif.toFixed(2),
          a.erreurPct.toFixed(4).replace('.', ','),
          a.tempsMs.toFixed(4).replace('.', ',')
        );
      }
      lignes.push(cells.join(';'));
    }
  }
  return lignes.join('\n');
}
