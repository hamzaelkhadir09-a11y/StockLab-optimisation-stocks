import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { BenchmarkView } from './components/BenchmarkView';
import { DonneesView } from './components/DonneesView';
import { LaboratoireView } from './components/LaboratoireView';
import { SolveursView } from './components/SolveursView';
import { TestsView } from './components/TestsView';
import {
  CONFIG_DEFAUT,
  type ArticleStock,
  type ModeleId,
  type ParametresBase,
  type ParametresSpecifiques,
} from './optimisation_stock/config';
import {
  chargerArticles,
  genererCSVResultats,
  sauvegarderArticles,
  telechargerFichier,
} from './optimisation_stock/donnees';
import { MODELES } from './optimisation_stock/modeles';

type Vue = 'laboratoire' | 'solveurs' | 'donnees' | 'tests' | 'benchmark';

const NAV_ITEMS: { id: Vue; label: string }[] = [
  { id: 'laboratoire', label: 'Laboratoire' },
  { id: 'solveurs', label: 'Solveurs' },
  { id: 'donnees', label: 'Données' },
  { id: 'benchmark', label: 'Benchmark' },
  { id: 'tests', label: 'Tests' },
];

export default function App() {
  const [vue, setVue] = useState<Vue>('laboratoire');
  const [modeleId, setModeleId] = useState<ModeleId>('eoq');
  const [base, setBase] = useState<ParametresBase>(CONFIG_DEFAUT.base);
  const [spec, setSpec] = useState<ParametresSpecifiques>(CONFIG_DEFAUT.specifiques);
  const [articles, setArticles] = useState<ArticleStock[]>(() => chargerArticles());

  useEffect(() => {
    sauvegarderArticles(articles);
  }, [articles]);

  const handleChangeBase = (patch: Partial<ParametresBase>) => {
    setBase((prev) => {
      const next = { ...prev, ...patch };
      if (patch.D !== undefined && spec.taux_production <= next.D) {
        setSpec((s) => ({ ...s, taux_production: next.D + 400 }));
      }
      return next;
    });
  };

  const handleChangeSpec = (patch: Partial<ParametresSpecifiques>) => {
    setSpec((prev) => ({ ...prev, ...patch }));
  };

  const handleReset = () => {
    setBase(CONFIG_DEFAUT.base);
    setSpec(CONFIG_DEFAUT.specifiques);
  };

  const handleExportGlobal = () => {
    const modele = MODELES[modeleId];
    const rows = articles.map((a) => {
      const specA: ParametresSpecifiques = {
        ...spec,
        L_delai_jours: a.L_delai_jours,
        sigma_jour: a.sigma_jour,
      };
      const qStar = modele.quantite_theorique(a.D, a.S, a.H, specA);
      const cout = modele.cout(a.D, a.S, a.H, qStar, specA);
      return {
        code: a.code,
        designation: a.designation,
        categorie: a.categorie,
        modele: modele.nomCourt,
        D: a.D,
        S: a.S,
        H: a.H,
        prix: a.prix,
        qOptimal: qStar,
        coutGestion: cout,
        commandesParAn: a.D / Math.max(qStar, 1e-6),
        cycleJours: (qStar / Math.max(a.D, 1e-6)) * spec.jours_par_an,
      };
    });
    telechargerFichier(`optimisation_stock_${modele.id}.csv`, genererCSVResultats(rows));
  };

  const handleChargerDansLabo = (article: ArticleStock) => {
    setBase((prev) => ({
      ...prev,
      D: article.D,
      S: article.S,
      H: article.H,
      prix: article.prix,
      prix_vente: Math.max(prev.prix_vente, Math.round(article.prix * 1.45)),
    }));
    setSpec((prev) => ({
      ...prev,
      L_delai_jours: article.L_delai_jours,
      sigma_jour: article.sigma_jour,
      taux_production: Math.max(prev.taux_production, article.D + 600),
    }));
    setVue('laboratoire');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      {/* Top Bar Contract : 3 zones strictes, 1 ligne */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <a
            href="#laboratoire"
            onClick={(e) => {
              e.preventDefault();
              setVue('laboratoire');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            StockLab
          </a>

          <nav
            className="flex items-center gap-5 sm:gap-7 text-sm font-medium text-slate-600 overflow-x-auto"
            aria-label="Navigation principale"
          >
            {NAV_ITEMS.map((item) => {
              const actif = vue === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setVue(item.id)}
                  className={`relative py-4 text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    actif ? 'text-slate-900 font-semibold' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                  {actif && (
                    <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[#1D4ED8]" />
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={handleExportGlobal}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Exporter CSV
          </button>
        </div>
      </header>

      {/* Contenu principal */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {vue === 'laboratoire' && (
          <LaboratoireView
            modeleId={modeleId}
            onSelectModele={setModeleId}
            base={base}
            spec={spec}
            onChangeBase={handleChangeBase}
            onChangeSpec={handleChangeSpec}
            onReset={handleReset}
          />
        )}
        {vue === 'solveurs' && (
          <SolveursView
            modeleId={modeleId}
            onSelectModele={setModeleId}
            base={base}
            spec={spec}
          />
        )}
        {vue === 'donnees' && (
          <DonneesView
            articles={articles}
            onChangeArticles={setArticles}
            modeleId={modeleId}
            onSelectModele={setModeleId}
            spec={spec}
            onChargerDansLabo={handleChargerDansLabo}
          />
        )}
        {vue === 'benchmark' && <BenchmarkView />}
        {vue === 'tests' && <TestsView base={base} spec={spec} />}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:px-6 lg:px-8">
          <span>StockLab · Atelier d&apos;optimisation mathématique des stocks</span>
          <span>
            Modèles EOQ, Backorder, EPQ, Remises, Point de commande &amp; Stochastique · Benchmark
            minimisation / maximisation
          </span>
        </div>
      </footer>
    </div>
  );
}
