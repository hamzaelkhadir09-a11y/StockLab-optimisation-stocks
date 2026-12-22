import { ArrowUpRight, Download, Plus, Search, Trash2, Upload } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type {
  ArticleStock,
  ModeleId,
  ParametresSpecifiques,
} from '../optimisation_stock/config';
import {
  genererCSVResultats,
  parserCSVArticles,
  telechargerFichier,
  type LigneExportResultat,
} from '../optimisation_stock/donnees';
import { LISTE_MODELES, MODELES } from '../optimisation_stock/modeles';
import { fmtEuro, fmtNombre } from './format';

interface DonneesViewProps {
  articles: ArticleStock[];
  onChangeArticles: (next: ArticleStock[]) => void;
  modeleId: ModeleId;
  onSelectModele: (id: ModeleId) => void;
  spec: ParametresSpecifiques;
  onChargerDansLabo: (article: ArticleStock) => void;
}

export function DonneesView({
  articles,
  onChangeArticles,
  modeleId,
  onSelectModele,
  spec,
  onChargerDansLabo,
}: DonneesViewProps) {
  const [recherche, setRecherche] = useState('');
  const [erreursImport, setErreursImport] = useState<string[]>([]);
  const [messageSucces, setMessageSucces] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const modele = MODELES[modeleId];

  const lignesCalculees = useMemo(() => {
    const filtre = recherche.trim().toLowerCase();
    return articles
      .filter(
        (a) =>
          !filtre ||
          a.code.toLowerCase().includes(filtre) ||
          a.designation.toLowerCase().includes(filtre) ||
          a.categorie.toLowerCase().includes(filtre)
      )
      .map((a) => {
        const specArticle: ParametresSpecifiques = {
          ...spec,
          L_delai_jours: a.L_delai_jours,
          sigma_jour: a.sigma_jour,
        };
        const qStar = modele.quantite_theorique(a.D, a.S, a.H, specArticle);
        const cout = modele.cout(a.D, a.S, a.H, qStar, specArticle);
        return {
          article: a,
          qStar,
          cout,
          commandesAn: a.D / Math.max(qStar, 1e-6),
          cycleJours: (qStar / Math.max(a.D, 1e-6)) * spec.jours_par_an,
        };
      });
  }, [articles, recherche, modele, spec]);

  const coutTotalPortefeuille = useMemo(
    () => lignesCalculees.reduce((acc, l) => acc + l.cout, 0),
    [lignesCalculees]
  );

  const handleImportFile = async (file: File) => {
    const text = await file.text();
    const { articles: importes, erreurs } = parserCSVArticles(text);
    setErreursImport(erreurs);
    if (importes.length > 0) {
      onChangeArticles([...importes, ...articles]);
      setMessageSucces(`${importes.length} article(s) importé(s) depuis ${file.name}.`);
      setTimeout(() => setMessageSucces(null), 5000);
    } else {
      setMessageSucces(null);
    }
  };

  const handleExport = () => {
    const exportRows: LigneExportResultat[] = lignesCalculees.map((l) => ({
      code: l.article.code,
      designation: l.article.designation,
      categorie: l.article.categorie,
      modele: modele.nomCourt,
      D: l.article.D,
      S: l.article.S,
      H: l.article.H,
      prix: l.article.prix,
      qOptimal: l.qStar,
      coutGestion: l.cout,
      commandesParAn: l.commandesAn,
      cycleJours: l.cycleJours,
    }));
    const csv = genererCSVResultats(exportRows);
    telechargerFichier(`resultats_${modele.id}.csv`, csv);
  };

  const handleAdd = () => {
    const n = articles.length + 1;
    const nouveau: ArticleStock = {
      id: `art-${Date.now()}`,
      code: `REF-${String(n).padStart(3, '0')}`,
      designation: 'Nouvel article de stock',
      categorie: 'Général',
      D: 800,
      S: 150,
      H: 6.5,
      prix: 32,
      L_delai_jours: 10,
      sigma_jour: 1.8,
    };
    onChangeArticles([nouveau, ...articles]);
  };

  const updateArticle = (id: string, patch: Partial<ArticleStock>) => {
    onChangeArticles(articles.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  };

  const deleteArticle = (id: string) => {
    onChangeArticles(articles.filter((a) => a.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
            Données & traitement par lot
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Importez votre catalogue CSV (séparateur <code className="font-mono">,</code> ou{' '}
            <code className="font-mono">;</code>), ajustez les paramètres par référence et exportez
            les résultats calculés (<code className="font-mono">donnees.py</code>).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImportFile(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5" />
            Importer CSV
          </button>
          <button
            type="button"
            onClick={handleAdd}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Ajouter un article
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E40AF] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Exporter résultats
          </button>
        </div>
      </div>

      {messageSucces && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {messageSucces}
        </div>
      )}

      {erreursImport.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 space-y-1">
          {erreursImport.map((err, i) => (
            <div key={i}>{err}</div>
          ))}
        </div>
      )}

      {/* Barre de recherche & modèle batch */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Filtrer par code, nom ou famille…"
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <label className="flex items-center gap-2">
            Modèle appliqué :
            <select
              value={modeleId}
              onChange={(e) => onSelectModele(e.target.value as ModeleId)}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
            >
              {LISTE_MODELES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.numero}. {m.nomCourt}
                </option>
              ))}
            </select>
          </label>
          <span className="font-mono tabular-nums text-slate-700">
            Total : {fmtEuro(coutTotalPortefeuille, 0)} /an
          </span>
        </div>
      </div>

      {/* Tableau des références */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {lignesCalculees.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <p className="text-sm font-medium text-slate-900">Aucun article affiché</p>
            <p className="text-xs text-slate-500">
              Ajustez le filtre de recherche ou importez un fichier CSV contenant les colonnes D, S et H.
            </p>
            <button
              type="button"
              onClick={handleAdd}
              className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E40AF] cursor-pointer"
            >
              Ajouter une référence
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-4 py-2.5 font-medium">Référence</th>
                  <th className="px-3 py-2.5 text-right font-medium">D (u/an)</th>
                  <th className="px-3 py-2.5 text-right font-medium">S (€)</th>
                  <th className="px-3 py-2.5 text-right font-medium">H (€/u/an)</th>
                  <th className="px-3 py-2.5 text-right font-medium">L (j)</th>
                  <th className="px-3 py-2.5 text-right font-medium">Q* optimal</th>
                  <th className="px-3 py-2.5 text-right font-medium">Coût annuel</th>
                  <th className="px-3 py-2.5 text-right font-medium">Cycle</th>
                  <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lignesCalculees.map(({ article, qStar, cout, cycleJours }) => (
                  <tr key={article.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5">
                      <div className="font-mono font-medium text-slate-900">{article.code}</div>
                      <div className="text-[11px] text-slate-500">
                        {article.designation} · {article.categorie}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <input
                        type="number"
                        min={1}
                        value={article.D}
                        onChange={(e) =>
                          updateArticle(article.id, { D: Math.max(1, Number(e.target.value)) })
                        }
                        className="w-20 rounded border border-transparent bg-transparent px-1.5 py-1 text-right font-mono tabular-nums text-slate-900 hover:border-slate-200 focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                      />
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <input
                        type="number"
                        min={1}
                        value={article.S}
                        onChange={(e) =>
                          updateArticle(article.id, { S: Math.max(1, Number(e.target.value)) })
                        }
                        className="w-16 rounded border border-transparent bg-transparent px-1.5 py-1 text-right font-mono tabular-nums text-slate-900 hover:border-slate-200 focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                      />
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <input
                        type="number"
                        min={0.1}
                        step={0.1}
                        value={article.H}
                        onChange={(e) =>
                          updateArticle(article.id, { H: Math.max(0.1, Number(e.target.value)) })
                        }
                        className="w-16 rounded border border-transparent bg-transparent px-1.5 py-1 text-right font-mono tabular-nums text-slate-900 hover:border-slate-200 focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                      />
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <input
                        type="number"
                        min={0}
                        value={article.L_delai_jours}
                        onChange={(e) =>
                          updateArticle(article.id, {
                            L_delai_jours: Math.max(0, Number(e.target.value)),
                          })
                        }
                        className="w-14 rounded border border-transparent bg-transparent px-1.5 py-1 text-right font-mono tabular-nums text-slate-900 hover:border-slate-200 focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                      />
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-[#1D4ED8]">
                      {fmtNombre(qStar, 1)} u
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-900">
                      {fmtEuro(cout, 0)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">
                      {fmtNombre(cycleJours, 1)} j
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onChargerDansLabo(article)}
                          title="Ouvrir dans le laboratoire"
                          className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-[#1D4ED8] hover:bg-[#EFF6FF] cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Analyser
                          <ArrowUpRight className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteArticle(article.id)}
                          aria-label={`Supprimer ${article.code}`}
                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-[#DC2626] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
