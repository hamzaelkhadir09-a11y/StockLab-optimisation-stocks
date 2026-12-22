import { Check, CheckCircle2, Copy, Download, Play, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ParametresBase, ParametresSpecifiques } from '../optimisation_stock/config';
import { telechargerFichier } from '../optimisation_stock/donnees';
import { FICHIERS_PYTHON } from '../optimisation_stock/pythonExport';
import { executerSuiteTests, type ResultatTest } from '../optimisation_stock/tests/suite';

interface TestsViewProps {
  base: ParametresBase;
  spec: ParametresSpecifiques;
}

export function TestsView({ base, spec }: TestsViewProps) {
  const [resultats, setResultats] = useState<ResultatTest[]>(() => executerSuiteTests(base, spec));
  const [filtreCat, setFiltreCat] = useState<string>('Toutes');
  const [filtreModele, setFiltreModele] = useState<string>('Tous');
  const [fichierPy, setFichierPy] = useState<string>('base');
  const [copie, setCopie] = useState(false);

  const relancer = () => {
    setResultats(executerSuiteTests(base, spec));
  };

  const filtres = useMemo(() => {
    return resultats.filter((t) => {
      const okCat = filtreCat === 'Toutes' || t.categorie === filtreCat;
      const okMod = filtreModele === 'Tous' || t.modeleNom === filtreModele;
      return okCat && okMod;
    });
  }, [resultats, filtreCat, filtreModele]);

  const nbReussis = resultats.filter((r) => r.reussi).length;
  const nbEchecs = resultats.length - nbReussis;
  const modelesDispo = useMemo(
    () => Array.from(new Set(resultats.map((r) => r.modeleNom))),
    [resultats]
  );

  const pyActif = FICHIERS_PYTHON[fichierPy] ?? FICHIERS_PYTHON.base;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(pyActif.code);
      setCopie(true);
      setTimeout(() => setCopie(false), 1800);
    } catch {
      setCopie(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
            Tests de calcul & modules Python
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Vérification automatisée des dérivées analytiques (par différences finies centrées), de
            la convexité, de la convergence des solveurs et des garde-fous de domaine sur les 6 modèles.
          </p>
        </div>

        <button
          type="button"
          onClick={relancer}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E40AF] cursor-pointer whitespace-nowrap shrink-0"
        >
          <Play className="h-3.5 w-3.5" />
          Exécuter tous les tests
        </button>
      </div>

      {/* Résumé chiffré sobre */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-slate-200 pb-4 text-xs">
        <span className="inline-flex items-center gap-1.5 font-medium text-[#059669]">
          <CheckCircle2 className="h-4 w-4" />
          <span className="font-mono tabular-nums">{nbReussis}</span> réussis
        </span>
        {nbEchecs > 0 && (
          <span className="inline-flex items-center gap-1.5 font-medium text-[#DC2626]">
            <XCircle className="h-4 w-4" />
            <span className="font-mono tabular-nums">{nbEchecs}</span> échec(s)
          </span>
        )}
        <span className="text-slate-500">·</span>
        <span className="text-slate-600">
          Total : <span className="font-mono tabular-nums font-medium">{resultats.length}</span>{' '}
          assertions exécutées
        </span>
      </div>

      {/* Filtres */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 overflow-x-auto">
          {['Toutes', 'Dérivées', 'Optimalité', 'Convergence', 'Validation'].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFiltreCat(cat)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filtreCat === cat
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <select
          value={filtreModele}
          onChange={(e) => setFiltreModele(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
          aria-label="Filtrer par modèle"
        >
          <option value="Tous">Tous les modèles</option>
          {modelesDispo.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      {/* Tableau des tests */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-4 py-2.5 font-medium">Modèle</th>
                <th className="px-4 py-2.5 font-medium">Test unitaire</th>
                <th className="px-3 py-2.5 font-medium">Attendu</th>
                <th className="px-3 py-2.5 font-medium">Obtenu</th>
                <th className="px-3 py-2.5 text-right font-medium">Écart</th>
                <th className="px-4 py-2.5 font-medium">Résultat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtres.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                    {t.modeleNom}
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">
                    <div>{t.nom}</div>
                    <div className="text-[11px] text-slate-400">{t.categorie}</div>
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums text-slate-600">
                    {t.attendu}
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums text-slate-900">
                    {t.obtenu}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {t.ecart}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    {t.reussi ? (
                      <span className="inline-flex items-center gap-1 font-medium text-[#059669]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Réussi
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-medium text-[#DC2626]">
                        <XCircle className="h-3.5 w-3.5" />
                        Échec
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Export des modules Python */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Code Python prêt à intégrer (<code className="font-mono text-xs">optimisation_stock/modeles/</code>)
            </h2>
            <p className="text-xs text-slate-500">{pyActif.role}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <select
              value={fichierPy}
              onChange={(e) => setFichierPy(e.target.value)}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              aria-label="Fichier Python à afficher"
            >
              {Object.entries(FICHIERS_PYTHON).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.chemin.replace('optimisation_stock/', '')}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              {copie ? <Check className="h-3.5 w-3.5 text-[#059669]" /> : <Copy className="h-3.5 w-3.5" />}
              {copie ? 'Copié' : 'Copier'}
            </button>
            <button
              type="button"
              onClick={() => {
                const nom = pyActif.chemin.split('/').pop() ?? 'modele.py';
                telechargerFichier(nom, pyActif.code, 'text/x-python;charset=utf-8;');
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              .py
            </button>
          </div>
        </div>
        <pre className="max-h-96 overflow-auto bg-[#0F172A] p-5 font-mono text-xs leading-relaxed text-slate-100">
          <code>{pyActif.code}</code>
        </pre>
      </section>
    </div>
  );
}
