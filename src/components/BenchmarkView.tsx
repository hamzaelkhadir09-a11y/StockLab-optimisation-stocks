import { CheckCircle2, Download, Play, RefreshCw, Zap } from 'lucide-react';
import { useState } from 'react';
import {
  LIBELLES_FAMILLE,
  executerBenchmark,
  genererCSVBenchmark,
  nomAlgo,
  type FamilleBenchmark,
  type LigneBenchmark,
  type MatriceBinaire,
  type MatriceGlobale,
  type ResultatBenchmark,
  type ResultatAlgoBenchmark,
} from '../optimisation_stock/benchmark';
import { telechargerFichier } from '../optimisation_stock/donnees';
import { fmtEuro, fmtNombre } from './format';

const COULEUR_TRAIN = '#BFDBFE';
const COULEUR_TEST = '#1D4ED8';
const COULEUR_TEMPS = '#059669';

export function BenchmarkView() {
  const [nbProduits, setNbProduits] = useState(10000);
  const [famille, setFamille] = useState<FamilleBenchmark>('minimisation');
  const [resultat, setResultat] = useState<ResultatBenchmark | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [progression, setProgression] = useState(0);

  const lancer = async () => {
    if (enCours) return;
    setEnCours(true);
    setProgression(0);
    setResultat(null);
    // Laisse le navigateur afficher la barre d'avancement avant les calculs.
    await new Promise<void>((resolve) => setTimeout(resolve, 40));
    try {
      const r = await executerBenchmark(nbProduits, (faits, total) =>
        setProgression(Math.round((faits / total) * 100))
      );
      setResultat(r);
    } finally {
      setEnCours(false);
    }
  };

  const synthese = resultat?.familles[famille];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
            Benchmark &amp; validation des solveurs
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-600">
            Protocole des notebooks <code className="font-mono text-slate-900">minimisation.ipynb</code> et{' '}
            <code className="font-mono text-slate-900">maximisation.ipynb</code> : 10 000 produits générés
            avec la graine 42, trois solveurs par famille, split train/test 80/20, précision (erreur &lt; 1 %),
            temps d&apos;exécution et matrices de confusion.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2 shrink-0">
          <div className="flex flex-col gap-1">
            <label htmlFor="nb-produits" className="text-[11px] font-medium text-slate-600">
              Produits générés
            </label>
            <select
              id="nb-produits"
              value={nbProduits}
              onChange={(e) => setNbProduits(Number(e.target.value))}
              disabled={enCours}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-[#1D4ED8] focus:outline-none disabled:opacity-50"
            >
              <option value={2000}>2 000 (rapide)</option>
              <option value={5000}>5 000</option>
              <option value={10000}>10 000 (complet)</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => void lancer()}
            disabled={enCours}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E40AF] disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {enCours ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            {enCours ? 'Calcul…' : resultat ? 'Relancer' : 'Lancer le benchmark'}
          </button>
          {resultat && !enCours && (
            <button
              type="button"
              onClick={() =>
                telechargerFichier(
                  `benchmark_${resultat.nbProduits}_produits.csv`,
                  genererCSVBenchmark(resultat)
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Exporter CSV
            </button>
          )}
        </div>
      </div>

      {enCours && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-600">
            <span>Simulation des {fmtNombre(nbProduits, 0)} produits…</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900">{progression} %</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-[#1D4ED8] transition-all"
              style={{ width: `${progression}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Chaque produit est résolu successivement en minimisation (grille, gradient, dichotomie) et en
            maximisation (grille, gradient, génétique).
          </p>
        </section>
      )}

      {!resultat && !enCours && (
        <section className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <Zap className="mx-auto h-7 w-7 text-[#1D4ED8]" />
          <h2 className="mt-3 text-sm font-semibold text-slate-900">Prêt à reproduire les expériences</h2>
          <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-slate-600">
            Cliquez sur « Lancer le benchmark ». Le calcul porte sur les deux familles de modèles et peut
            prendre quelques secondes selon le nombre de produits choisi. Les résultats restent affichés
            dans cette session et peuvent être exportés au format CSV.
          </p>
        </section>
      )}

      {resultat && synthese && (
        <>
          {/* Synthèse globale */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Carte titre="Produits simulés" valeur={fmtNombre(resultat.nbProduits, 0)} />
            <Carte
              titre="Train / Test"
              valeur={`${fmtNombre(synthese.nbTrain, 0)} / ${fmtNombre(synthese.nbTest, 0)}`}
            />
            <Carte
              titre="Meilleur algo (mode)"
              valeur={nomAlgo(synthese.meilleurMajoritaire, famille)}
            />
            <Carte
              titre="Temps total de calcul"
              valeur={`${fmtNombre(resultat.dureeMs / 1000, 2)} s`}
            />
          </div>

          {/* Sélecteur de famille */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['minimisation', 'maximisation'] as FamilleBenchmark[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFamille(f)}
                  className={`rounded-md px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    famille === f
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {LIBELLES_FAMILLE[f]}
                </button>
              ))}
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" />
              Plus rapide : <strong className="font-semibold text-slate-900">{nomAlgo(synthese.plusRapide, famille)}</strong>
            </span>
          </div>

          {/* Accuracy par modèle */}
          <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">
                Accuracy par modèle — {LIBELLES_FAMILLE[famille]}
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Succès = erreur relative sur Q* inférieure à 1 % · référence Q* = √(2·D·S/H)
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-5 py-2.5 font-medium">Modèle</th>
                    <th className="px-4 py-2.5 text-right font-medium">Train acc.</th>
                    <th className="px-4 py-2.5 text-right font-medium">Test acc.</th>
                    <th className="px-4 py-2.5 text-right font-medium">Erreur moy. test</th>
                    <th className="px-4 py-2.5 text-right font-medium">
                      {famille === 'maximisation' ? 'Profit moy. test' : 'Coût moy. test'}
                    </th>
                    <th className="px-5 py-2.5 text-right font-medium">Temps moy.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {synthese.algorithmes.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-medium text-slate-900">{m.nom}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                        {fmtNombre(m.accuracyTrain, 2)} %
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span
                          className={`font-mono tabular-nums font-semibold ${
                            m.accuracyTest >= 99 ? 'text-[#059669]' : 'text-[#B45309]'
                          }`}
                        >
                          {fmtNombre(m.accuracyTest, 2)} %
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                        {fmtNombre(m.erreurMoyTest, 3)} %
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900">
                        {fmtEuro(m.objectifMoyenTest, 2)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-600">
                        {fmtNombre(m.tempsMoyMs, 4)} ms
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Deux graphiques comparatifs */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900">Précision Train vs Test</h2>
                <div className="flex gap-3 text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: COULEUR_TRAIN }} />
                    Train
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: COULEUR_TEST }} />
                    Test
                  </span>
                </div>
              </div>
              <div className="space-y-3">
                {synthese.algorithmes.map((m) => (
                  <div key={m.id} className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700">{m.nom}</span>
                      <span className="font-mono tabular-nums text-slate-600">
                        {fmtNombre(m.accuracyTest, 1)} %
                      </span>
                    </div>
                    <Barre valeur={m.accuracyTrain} max={100} couleur={COULEUR_TRAIN} />
                    <Barre valeur={m.accuracyTest} max={100} couleur={COULEUR_TEST} />
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900">Temps moyen par produit</h2>
                <span className="text-[11px] text-slate-500">
                  Total sur {fmtNombre(resultat.nbProduits, 0)} produits :{' '}
                  {fmtNombre(
                    synthese.algorithmes.reduce((s, m) => s + m.tempsMoyMs, 0) * resultat.nbProduits / 1000,
                    2
                  )}{' '}
                  s
                </span>
              </div>
              <div className="space-y-4">
                {synthese.algorithmes.map((m) => (
                  <div key={m.id} className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700">
                        {m.nom}
                        {m.id === synthese.plusRapide && (
                          <span className="ml-2 font-normal text-[#059669]">le plus rapide</span>
                        )}
                      </span>
                      <span className="font-mono tabular-nums text-slate-600">
                        {fmtNombre(m.tempsMoyMs, 4)} ms
                      </span>
                    </div>
                    <Barre
                      valeur={m.tempsMoyMs}
                      max={Math.max(...synthese.algorithmes.map((a) => a.tempsMoyMs))}
                      couleur={COULEUR_TEMPS}
                    />
                  </div>
                ))}
              </div>
            </section>
          </div>

          <p className="-mt-4 text-[11px] text-slate-500">
            Temps mesurés dans le navigateur (JavaScript) : ils ne sont pas directement comparables avec
            ceux des notebooks Python.
          </p>

          {/* Matrices de confusion */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Matrices de confusion (test)</h2>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Prédiction = « erreur &lt; 1 % » · réalité = « cet algo est le meilleur pour le produit ».
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {synthese.matricesBinaires.map((m) => (
                <MatriceBinaireCarte key={m.id} matrice={m} />
              ))}
            </div>
            <div className="border-t border-slate-100 pt-4">
              <h3 className="mb-2 text-xs font-semibold text-slate-800">Matrice globale — meilleur algo</h3>
              <MatriceGlobaleTable matrice={synthese.matriceGlobale} famille={famille} />
            </div>
          </section>

          {/* Exemples de produits du jeu de test */}
          <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">Test sur 3 produits</h2>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Premiers produits du jeu de test (tirage aléatoire graine 42).
              </p>
            </div>
            <div className="divide-y divide-slate-100">
              {synthese.test.slice(0, 3).map((ligne) => (
                <ExempleProduit key={ligne.produit.id} ligne={ligne} famille={famille} />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function Carte({ titre, valeur }: { titre: string; valeur: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
      <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{titre}</div>
      <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900">{valeur}</div>
    </div>
  );
}

function Barre({ valeur, max, couleur }: { valeur: number; max: number; couleur: string }) {
  const largeur = max <= 0 ? 0 : Math.min(100, Math.max(0, (valeur / max) * 100));
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
      <div className="h-full rounded-full" style={{ width: `${largeur}%`, backgroundColor: couleur }} />
    </div>
  );
}

function MatriceBinaireCarte({ matrice }: { matrice: MatriceBinaire }) {
  const cellules = [
    { label: 'TN', valeur: matrice.vraisNegatifs },
    { label: 'FP', valeur: matrice.fauxPositifs },
    { label: 'FN', valeur: matrice.fauxNegatifs },
    { label: 'TP', valeur: matrice.vraisPositifs },
  ];
  return (
    <div className="rounded-lg border border-slate-200 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-900">{matrice.nom}</span>
        <span className="font-mono text-[11px] tabular-nums text-slate-500">
          {fmtNombre(matrice.accuracy, 1)} %
        </span>
      </div>
      <div className="grid grid-cols-2 gap-1 text-center text-[11px]">
        {cellules.map((c) => (
          <div key={c.label} className="rounded bg-slate-50 px-2 py-2">
            <div className="font-medium text-slate-500">{c.label}</div>
            <div className="font-mono font-semibold tabular-nums text-slate-900">{c.valeur}</div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[10px] text-slate-500">
        <span>Réel : pas meilleur / meilleur</span>
        <span>Prédit : échec / succès</span>
      </div>
    </div>
  );
}

function MatriceGlobaleTable({
  matrice,
  famille,
}: {
  matrice: MatriceGlobale;
  famille: FamilleBenchmark;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full max-w-lg text-left text-xs">
        <thead>
          <tr className="text-slate-500">
            <th className="px-2 py-1.5 font-medium">Réel \ Prédit</th>
            {matrice.labels.map((id) => (
              <th key={id} className="px-2 py-1.5 text-center font-medium">
                {nomAlgo(id, famille)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matrice.labels.map((id, i) => (
            <tr key={id} className="border-t border-slate-100">
              <td className="px-2 py-1.5 font-medium text-slate-700">{nomAlgo(id, famille)}</td>
              {matrice.valeurs[i].map((v, j) => (
                <td
                  key={j}
                  className={`px-2 py-1.5 text-center font-mono tabular-nums ${
                    i === j ? 'font-semibold text-[#059669]' : 'text-slate-500'
                  }`}
                >
                  {v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ExempleProduit({
  ligne,
  famille,
}: {
  ligne: LigneBenchmark;
  famille: FamilleBenchmark;
}) {
  const p = ligne.produit;
  const formatAlgo = (a: ResultatAlgoBenchmark) =>
    `${a.nom} -> Q=${fmtNombre(a.Q, 2)} | Erreur=${fmtNombre(a.erreurPct, 2)} % | ${
      famille === 'maximisation' ? 'Profit' : 'Coût'
    }=${fmtEuro(a.objectif, 2)} | Temps=${fmtNombre(a.tempsMs, 4)} ms`;

  return (
    <div className="px-5 py-3 text-xs">
      <div className="font-semibold text-slate-900">{p.produit}</div>
      <div className="mt-1 font-mono text-[11px] text-slate-500">
        D={fmtNombre(p.D, 0)} S={fmtNombre(p.S, 0)} H={fmtNombre(p.H, 2)} Prix={fmtEuro(p.prix, 2)} | Q*=
        {fmtNombre(ligne.Q_theorique, 2)}
      </div>
      <div className="mt-2 space-y-1 font-mono text-[11px] text-slate-700">
        {ligne.algorithmes.map((a) => (
          <div key={a.id} className="flex items-start gap-1.5">
            <span>{a.erreurPct < 1 ? '✅' : '❌'}</span>
            <span>{formatAlgo(a)}</span>
          </div>
        ))}
        <div className="pt-1 font-sans font-semibold text-slate-900">
          Meilleur algo : {nomAlgo(ligne.meilleur, famille)}
        </div>
      </div>
    </div>
  );
}
