import { useMemo, useState } from 'react';
import {
  analyserModele,
  deriveeFiniePremiere,
  echantillonnerCourbes,
} from '../optimisation_stock/analyse';
import type {
  ModeleId,
  ParametresBase,
  ParametresSpecifiques,
} from '../optimisation_stock/config';
import { LISTE_MODELES, MODELES } from '../optimisation_stock/modeles';
import { calculerBornesRecherche } from '../optimisation_stock/solveurs';
import { ControlDeck } from './ControlDeck';
import { CostChart, type ModeGraphique } from './CostChart';
import { InventoryProfileChart } from './InventoryProfileChart';
import { fmtEuro, fmtNombre, fmtScientifique } from './format';

interface LaboratoireViewProps {
  modeleId: ModeleId;
  onSelectModele: (id: ModeleId) => void;
  base: ParametresBase;
  spec: ParametresSpecifiques;
  onChangeBase: (patch: Partial<ParametresBase>) => void;
  onChangeSpec: (patch: Partial<ParametresSpecifiques>) => void;
  onReset: () => void;
}

type OngletGraphique = ModeGraphique | 'profil';

export function LaboratoireView({
  modeleId,
  onSelectModele,
  base,
  spec,
  onChangeBase,
  onChangeSpec,
  onReset,
}: LaboratoireViewProps) {
  const [onglet, setOnglet] = useState<OngletGraphique>('cout');
  const [qProbeManuel, setQProbeManuel] = useState<number | null>(null);

  const modele = MODELES[modeleId];
  const synthese = useMemo(() => analyserModele(modele, base, spec), [modele, base, spec]);

  const { qMin, qMax } = useMemo(
    () => calculerBornesRecherche(synthese.qTheorique, spec, modele),
    [synthese.qTheorique, spec, modele]
  );

  const qProbe = useMemo(() => {
    if (qProbeManuel === null) return synthese.qTheorique;
    return Math.min(Math.max(qProbeManuel, qMin), qMax);
  }, [qProbeManuel, synthese.qTheorique, qMin, qMax]);

  const courbes = useMemo(
    () => echantillonnerCourbes(modele, base, spec, qMin, qMax, 190),
    [modele, base, spec, qMin, qMax]
  );

  const probeEval = useMemo(() => {
    const cout = modele.cout(base.D, base.S, base.H, qProbe, spec);
    const d1 = modele.derivee_premiere(base.D, base.S, base.H, qProbe, spec);
    const d1Num = deriveeFiniePremiere(modele, base, spec, qProbe, 1e-3);
    const d2 = modele.derivee_seconde(base.D, base.S, base.H, qProbe, spec);
    const obj = modele.objectif(
      base.D,
      base.S,
      base.H,
      base.prix,
      base.prix_vente,
      qProbe,
      base.mode,
      spec
    );
    return { cout, d1, d1Num, d2, obj };
  }, [modele, base, spec, qProbe]);

  return (
    <div className="space-y-6">
      {/* En-tête éditorial + sélecteur de modèle */}
      <div className="space-y-4">
        <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
              {modele.numero}. {modele.nom}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">{modele.description}</p>
          </div>
          <div className="text-xs font-mono text-slate-500 whitespace-nowrap shrink-0">
            {modele.fichierPython} · {modele.discontinu ? 'Par morceaux' : 'Convexe C²'}
          </div>
        </div>

        {/* Sélecteur segmenté des 6 modèles */}
        <div
          className="flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1"
          role="tablist"
          aria-label="Sélection du modèle mathématique"
        >
          {LISTE_MODELES.map((m) => {
            const actif = m.id === modeleId;
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={actif}
                onClick={() => {
                  onSelectModele(m.id);
                  setQProbeManuel(null);
                }}
                className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  actif
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {m.numero}. {m.nomCourt}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bandeau KPI (4 métriques principales) */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 lg:grid-cols-4">
        <div className="bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Quantité optimale Q*</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {fmtNombre(synthese.qTheorique, 1)}{' '}
            <span className="text-sm font-normal text-slate-500">u</span>
          </div>
        </div>
        <div className="bg-white p-4">
          <div className="text-xs font-medium text-slate-500">
            {modele.id === 'remises' ? 'Coût total minimal' : 'Coût de gestion min'}
          </div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {fmtEuro(synthese.coutMinimum, 0)}
            <span className="text-sm font-normal text-slate-500"> /an</span>
          </div>
        </div>
        <div className="bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Commandes par an</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {fmtNombre(synthese.nombreCommandesAn, 2)}
          </div>
        </div>
        <div className="bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Cycle optimal T*</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {fmtNombre(synthese.cycleJours, 1)}{' '}
            <span className="text-sm font-normal text-slate-500">j</span>
          </div>
        </div>
      </div>

      {/* Métriques spécifiques en ligne discrète */}
      {synthese.metriquesSpecifiques.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-slate-200 pb-4 text-xs text-slate-600">
          {synthese.metriquesSpecifiques.map((ms) => (
            <span key={ms.label} className="inline-flex items-baseline gap-1.5">
              <span>{ms.label}</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {ms.valeur}
                {ms.unite ? ` ${ms.unite}` : ''}
              </span>
            </span>
          ))}
        </div>
      )}

      {/* Alerte de validation si hors domaine */}
      {synthese.erreurValidation && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
          Paramètre invalide : {synthese.erreurValidation}
        </div>
      )}

      {/* Zone de travail 2 colonnes : scène graphique + deck de contrôle */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px] items-start">
        <div className="space-y-6">
          {/* Carte graphique principale */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                {(
                  [
                    { id: 'cout', label: 'Coût C(Q)' },
                    { id: 'derivee1', label: "Dérivée C'(Q)" },
                    { id: 'derivee2', label: "Convexité C''(Q)" },
                    { id: 'profil', label: 'Profil de stock' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setOnglet(t.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      onglet === t.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setQProbeManuel(null)}
                className="text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Centrer sur Q*
              </button>
            </div>

            {onglet === 'profil' ? (
              <InventoryProfileChart
                modele={modele}
                base={base}
                spec={spec}
                qStar={synthese.qTheorique}
              />
            ) : (
              <CostChart
                points={courbes}
                modele={modele}
                spec={spec}
                qStar={synthese.qTheorique}
                qProbe={qProbe}
                onSelectQ={(q) => setQProbeManuel(q)}
                mode={onglet}
              />
            )}
          </section>

          {/* Contrat mathématique évalué au point Q */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Contrat mathématique en Q = {fmtNombre(qProbe, 1)} u
              </h2>
              <span className="text-xs font-mono text-slate-500">
                modeles/base.py → interface commune
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-medium">Fonction</th>
                    <th className="py-2 pr-4 font-medium">Expression analytique</th>
                    <th className="py-2 text-right font-medium">Valeur en Q</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-2.5 pr-4 font-mono text-slate-900">cout(D, S, H, Q)</td>
                    <td className="py-2.5 pr-4 font-mono text-slate-600">
                      {modele.formules[0]?.expression}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums font-medium text-slate-900">
                      {fmtEuro(probeEval.cout, 2)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-mono text-slate-900">derivee_premiere(...)</td>
                    <td className="py-2.5 pr-4 font-mono text-slate-600">
                      Diff. finie : {fmtScientifique(probeEval.d1Num)}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums font-medium text-slate-900">
                      {fmtScientifique(probeEval.d1)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-mono text-slate-900">derivee_seconde(...)</td>
                    <td className="py-2.5 pr-4 font-mono text-slate-600">
                      Condition de convexité (&gt; 0)
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums font-medium text-[#059669]">
                      {fmtScientifique(probeEval.d2)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-mono text-slate-900">quantite_theorique(...)</td>
                    <td className="py-2.5 pr-4 font-mono text-slate-600">
                      {modele.formules[3]?.expression ?? modele.formules[modele.formules.length - 1]?.expression}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums font-medium text-slate-900">
                      {fmtNombre(synthese.qTheorique, 2)} u
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-mono text-slate-900">objectif(..., mode)</td>
                    <td className="py-2.5 pr-4 font-mono text-slate-600">{base.mode}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums font-medium text-slate-900">
                      {fmtEuro(probeEval.obj, 2)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <ControlDeck
          modeleId={modeleId}
          base={base}
          spec={spec}
          qProbe={qProbe}
          qMin={qMin}
          qMax={qMax}
          onChangeBase={onChangeBase}
          onChangeSpec={onChangeSpec}
          onChangeQProbe={setQProbeManuel}
          onReset={() => {
            onReset();
            setQProbeManuel(null);
          }}
        />
      </div>
    </div>
  );
}
