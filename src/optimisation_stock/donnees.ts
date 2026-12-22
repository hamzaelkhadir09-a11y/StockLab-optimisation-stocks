import { ARTICLES_INITIAUX, type ArticleStock } from './config';

const STORAGE_KEY = 'stocklab_articles_v1';

export function chargerArticles(): ArticleStock[] {
  try {
    const brut = localStorage.getItem(STORAGE_KEY);
    if (!brut) return ARTICLES_INITIAUX;
    const parsed = JSON.parse(brut);
    if (!Array.isArray(parsed) || parsed.length === 0) return ARTICLES_INITIAUX;
    return parsed;
  } catch {
    return ARTICLES_INITIAUX;
  }
}

export function sauvegarderArticles(articles: ArticleStock[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(articles));
  } catch {
    // Stockage local indisponible
  }
}

export interface ResultatImportCSV {
  articles: ArticleStock[];
  erreurs: string[];
}

/**
 * Parseur CSV tolérant (, ou ;) pour les articles de stock (`donnees.py`).
 * Colonnes attendues : code, designation, categorie, D, S, H, prix, L_delai_jours, sigma_jour
 */
export function parserCSVArticles(contenu: string): ResultatImportCSV {
  const lignes = contenu
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lignes.length < 2) {
    return {
      articles: [],
      erreurs: ['Le fichier CSV doit contenir une ligne d’en-tête et au moins une ligne de données.'],
    };
  }

  const sep = lignes[0].includes(';') ? ';' : ',';
  const headers = lignes[0]
    .split(sep)
    .map((h) => h.trim().replace(/^"|"$/g, '').toLowerCase());

  const idx = (noms: string[]) => headers.findIndex((h) => noms.includes(h));
  const iCode = idx(['code', 'sku', 'ref', 'reference']);
  const iDes = idx(['designation', 'désignation', 'nom', 'libelle', 'description']);
  const iCat = idx(['categorie', 'catégorie', 'famille']);
  const iD = idx(['d', 'demande', 'demande_annuelle']);
  const iS = idx(['s', 'cout_commande', 'passation']);
  const iH = idx(['h', 'cout_possession', 'possession']);
  const iPrix = idx(['prix', 'prix_unitaire', 'p']);
  const iL = idx(['l_delai_jours', 'l', 'delai', 'delai_jours']);
  const iSigma = idx(['sigma_jour', 'sigma', 'ecart_type']);

  if (iD < 0 || iS < 0 || iH < 0) {
    return {
      articles: [],
      erreurs: [
        'Colonnes obligatoires introuvables : D, S et H doivent figurer dans l’en-tête.',
      ],
    };
  }

  const articles: ArticleStock[] = [];
  const erreurs: string[] = [];

  for (let r = 1; r < lignes.length; r++) {
    const cells = lignes[r].split(sep).map((c) => c.trim().replace(/^"|"$/g, ''));
    const toNum = (index: number, def = 0) => {
      if (index < 0 || !cells[index]) return def;
      const n = Number(cells[index].replace(',', '.'));
      return Number.isFinite(n) ? n : NaN;
    };

    const D = toNum(iD);
    const S = toNum(iS);
    const H = toNum(iH);
    const prix = toNum(iPrix, 25);
    const L = toNum(iL, 10);
    const sigma = toNum(iSigma, 1.5);

    if (!Number.isFinite(D) || D <= 0 || !Number.isFinite(S) || S <= 0 || !Number.isFinite(H) || H <= 0) {
      erreurs.push(`Ligne ${r + 1} ignorée : valeurs numériques invalides pour D, S ou H.`);
      continue;
    }

    articles.push({
      id: `csv-${Date.now()}-${r}`,
      code: iCode >= 0 && cells[iCode] ? cells[iCode] : `ART-${r}`,
      designation: iDes >= 0 && cells[iDes] ? cells[iDes] : `Article importé ${r}`,
      categorie: iCat >= 0 && cells[iCat] ? cells[iCat] : 'Importé',
      D,
      S,
      H,
      prix: Number.isFinite(prix) && prix > 0 ? prix : 25,
      L_delai_jours: Number.isFinite(L) && L >= 0 ? L : 10,
      sigma_jour: Number.isFinite(sigma) && sigma >= 0 ? sigma : 1.5,
    });
  }

  return { articles, erreurs };
}

export interface LigneExportResultat {
  code: string;
  designation: string;
  categorie: string;
  modele: string;
  D: number;
  S: number;
  H: number;
  prix: number;
  qOptimal: number;
  coutGestion: number;
  commandesParAn: number;
  cycleJours: number;
}

export function genererCSVResultats(lignes: LigneExportResultat[]): string {
  const entetes = [
    'code',
    'designation',
    'categorie',
    'modele',
    'D',
    'S',
    'H',
    'prix',
    'Q_optimal',
    'cout_gestion_annuel',
    'commandes_par_an',
    'cycle_jours',
  ];
  const corps = lignes.map((l) =>
    [
      l.code,
      `"${l.designation.replace(/"/g, '""')}"`,
      l.categorie,
      l.modele,
      l.D,
      l.S,
      l.H,
      l.prix.toFixed(2),
      l.qOptimal.toFixed(2),
      l.coutGestion.toFixed(2),
      l.commandesParAn.toFixed(2),
      l.cycleJours.toFixed(1),
    ].join(';')
  );
  return [entetes.join(';'), ...corps].join('\n');
}

export function telechargerFichier(nom: string, contenu: string, mime = 'text/csv;charset=utf-8;'): void {
  const blob = new Blob([contenu], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nom;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
