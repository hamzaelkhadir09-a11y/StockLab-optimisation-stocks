import { AlertTriangle, CheckCircle2, Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { comparerSolveurs, echantillonnerCourbes } from '../optimisation_stock/analyse';
import {
  CONFIG_DEFAUT,
  type ModeleId,
  type ParametresBase,
  type ParametresSpecifiques,
  type SolveurId,
} from '../optimisation_stock/config';
import { LISTE_MODELES, MODELES } from '../optimisation_stock/modeles';
import { COULEURS_SOLVEURS, ConvergenceChart } from './ConvergenceChart';
import { CostChart } from './CostChart';
import { fmtEuro, fmtNombre } from './format';

interface SolveursViewProps {
  modeleId: ModeleId;
  onSelectModele: (id: ModeleId) => void;
  base: ParametresBase;
  spec: ParametresSpecifiques;
}

export function SolveursView({
  modeleId,
  onSelectModele,
  base,
  spec,
}: SolveursViewProps) {
  const [hyper, setHyper] = useState(CONFIG_DEFAUT.solveurs);
  const [focusId, setFocusId] = useState<SolveurId>('gradient');
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(false);

  const modele = MODELES[modeleId];

  const bench = useMemo(
    () => comparerSolveurs(modele, base, spec, hyper),
    [modele, base, spec, hyper]
  );

  const courbes = useMemo(
    () => echantillonnerCourbes(modele, base, spec, bench.qMin, bench.qMax, 180),
    [modele, base, spec, bench.qMin, bench.qMax]
  );

  const maxSteps = useMemo(() => {
    const target = bench.resultats.find((r) => r.resultat.id === focusId);
    if (!target) return 1;
    return Math.max(1, target.resultat.historique.length);
  }, [bench.resultats, focusId]);

  const effectiveStep = Math.min(stepIndex, maxSteps - 1);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setStepIndex((prev) => {
        if (prev >= maxSteps - 1) {
          setPlaying(false);
          return maxSteps - 1;
        }
        return prev + 1;
      });
    }, 110);
    return () => window.clearInterval(timer);
  }, [playing, maxSteps]);

  const focusBench = bench.resultats.find((r) => r.resultat.id === focusId) ?? bench.resultats[0];
  const focusPoint = focusBench.resultat.historique[effectiveStep] ?? {
    Q: focusBench.resultat.qOptimal,
    objectif: focusBench.resultat.objectifOptimal,
    iteration: 0,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
            Comparaison des solveurs
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Les quatre algorithmes ne consomment que <code className="font-mono text-slate-900">objectif</code> et{' '}
            <code className="font-mono text-slate-900">derivee_premiere</code> : ils s&apos;exécutent à
            l&apos;identique sur chaque modèle.
          </p>
        </div>

        <select
          value={modeleId}
          onChange={(e) => {
            onSelectModele(e.target.value as ModeleId);
            setStepIndex(0);
            setPlaying(false);
          }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
          aria-label="Modèle à résoudre"
        >
          {LISTE_MODELES.map((m) => (
            <option key={m.id} value={m.id}>
              {m.numero}. {m.nom}
            </option>
          ))}
        </select>
      </div>

      {/* Tableau de synthèse */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5 text-xs">
          <span className="font-semibold text-slate-900">
            Référence analytique : Q* ={' '}
            <span className="font-mono tabular-nums">{fmtNombre(bench.qTheorique, 2)} u</span> · C* ={' '}
            <span className="font-mono tabular-nums">{fmtEuro(bench.coutTheorique, 2)}</span>
          </span>
          <span className="font-mono tabular-nums text-slate-500">
            Domaine [{Math.round(bench.qMin)} ; {Math.round(bench.qMax)}] u
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-5 py-2.5 font-medium">Solveur</th>
                <th className="px-4 py-2.5 text-right font-medium">Q* trouvé</th>
                <th className="px-4 py-2.5 text-right font-medium">Coût C(Q*)</th>
                <th className="px-4 py-2.5 text-right font-medium">Écart Q*</th>
                <th className="px-4 py-2.5 text-right font-medium">Itér. / Éval.</th>
                <th className="px-4 py-2.5 text-right font-medium">Temps</th>
                <th className="px-5 py-2.5 font-medium">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bench.resultats.map(({ resultat, ecartQPct, ecartCoutPct }) => {
                const isSelected = resultat.id === focusId;
                const optimal = ecartCoutPct < 0.25;
                return (
                  <tr
                    key={resultat.id}
                    onClick={() => {
                      setFocusId(resultat.id);
                      setStepIndex(0);
                      setPlaying(false);
                    }}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#EFF6FF]/60' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2 font-medium text-slate-900">
                        <span
                          className="h-2.5 w-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: COULEURS_SOLVEURS[resultat.id] }}
                        />
                        {resultat.nom}
                      </div>
                      <div className="mt-0.5 pl-4 font-mono text-[11px] text-slate-500">
                        {resultat.fichierPython}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-slate-900">
                      {fmtNombre(resultat.qOptimal, 2)} u
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900">
                      {fmtEuro(resultat.coutGestion, 2)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {ecartQPct < 0.001 ? '< 0,001 %' : `${fmtNombre(ecartQPct, 3)} %`}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600">
                      {resultat.iterations} / {resultat.evaluations}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600">
                      {fmtNombre(resultat.tempsMs, 2)} ms
                    </td>
                    <td className="px-5 py-3">
                      {optimal ? (
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#059669]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Optimal
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#B45309]">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Minimum local
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Deux graphiques : convergence globale + replay pas-à-pas sur C(Q) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Trajectoire de convergence</h2>
            <span className="text-xs text-slate-500">
              Étape {effectiveStep + 1} / {maxSteps}
            </span>
          </div>
          <ConvergenceChart
            resultats={bench.resultats}
            qTheorique={bench.qTheorique}
            stepLimit={effectiveStep === 0 && !playing ? null : effectiveStep + 1}
          />
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Animation : {focusBench.resultat.nom}
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  if (effectiveStep >= maxSteps - 1) setStepIndex(0);
                  setPlaying((p) => !p);
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#1D4ED8] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1E40AF] cursor-pointer"
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {playing ? 'Pause' : 'Lire'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setStepIndex((prev) => Math.min(maxSteps - 1, prev + 1));
                }}
                aria-label="Étape suivante"
                className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <SkipForward className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setStepIndex(0);
                }}
                aria-label="Réinitialiser l'animation"
                className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <CostChart
            points={courbes}
            modele={modele}
            spec={spec}
            qStar={bench.qTheorique}
            qProbe={focusPoint.Q}
            onSelectQ={() => {}}
            mode="cout"
            solverMarker={{
              label: focusBench.resultat.nom,
              Q: focusPoint.Q,
              color: COULEURS_SOLVEURS[focusBench.resultat.id],
            }}
          />
          {focusBench.resultat.note && (
            <p className="text-xs text-slate-600">{focusBench.resultat.note}</p>
          )}
        </section>
      </div>

      {/* Réglage des hyperparamètres */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Hyperparamètres des solveurs</h2>
          <button
            type="button"
            onClick={() => setHyper(CONFIG_DEFAUT.solveurs)}
            className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            Valeurs par défaut
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <div className="space-y-1.5">
            <div className="flex justify-between">
              <label className="text-slate-700 font-medium">Grille — points</label>
              <span className="font-mono tabular-nums font-semibold">{hyper.gridPoints}</span>
            </div>
            <input
              type="range"
              className="studio-slider"
              min={40}
              max={1200}
              step={20}
              value={hyper.gridPoints}
              onChange={(e) => setHyper((h) => ({ ...h, gridPoints: Number(e.target.value) }))}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between">
              <label className="text-slate-700 font-medium">Gradient — pas initial</label>
              <span className="font-mono tabular-nums font-semibold">{hyper.gradientLr}</span>
            </div>
            <input
              type="range"
              className="studio-slider"
              min={10}
              max={600}
              step={10}
              value={hyper.gradientLr}
              onChange={(e) => setHyper((h) => ({ ...h, gradientLr: Number(e.target.value) }))}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between">
              <label className="text-slate-700 font-medium">Génétique — population</label>
              <span className="font-mono tabular-nums font-semibold">{hyper.genetiquePopulation}</span>
            </div>
            <input
              type="range"
              className="studio-slider"
              min={16}
              max={120}
              step={4}
              value={hyper.genetiquePopulation}
              onChange={(e) =>
                setHyper((h) => ({ ...h, genetiquePopulation: Number(e.target.value) }))
              }
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between">
              <label className="text-slate-700 font-medium">Génétique — générations</label>
              <span className="font-mono tabular-nums font-semibold">{hyper.genetiqueGenerations}</span>
            </div>
            <input
              type="range"
              className="studio-slider"
              min={15}
              max={150}
              step={5}
              value={hyper.genetiqueGenerations}
              onChange={(e) =>
                setHyper((h) => ({ ...h, genetiqueGenerations: Number(e.target.value) }))
              }
            />
          </div>
        </div>
      </section>
    </div>
  );
}
