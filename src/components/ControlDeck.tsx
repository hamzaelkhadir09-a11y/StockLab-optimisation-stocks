import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import type {
  ModeObjectif,
  ModeleId,
  PalierRemise,
  ParametresBase,
  ParametresSpecifiques,
} from '../optimisation_stock/config';
import { fmtEuro, fmtNombre } from './format';

interface ControlDeckProps {
  modeleId: ModeleId;
  base: ParametresBase;
  spec: ParametresSpecifiques;
  qProbe: number;
  qMin: number;
  qMax: number;
  onChangeBase: (patch: Partial<ParametresBase>) => void;
  onChangeSpec: (patch: Partial<ParametresSpecifiques>) => void;
  onChangeQProbe: (q: number) => void;
  onReset: () => void;
}

interface SliderRowProps {
  label: string;
  symbol: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (val: number) => void;
  displayValue?: string;
}

function SliderRow({
  label,
  symbol,
  value,
  min,
  max,
  step,
  unit,
  onChange,
  displayValue,
}: SliderRowProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <label className="font-medium text-slate-700">
          {label} <span className="font-mono text-slate-400">{symbol}</span>
        </label>
        <span className="font-mono tabular-nums font-semibold text-slate-900">
          {displayValue ?? `${fmtNombre(value, step < 1 ? 1 : 0)} ${unit}`}
        </span>
      </div>
      <input
        type="range"
        className="studio-slider"
        min={min}
        max={max}
        step={step}
        value={Math.min(Math.max(value, min), max)}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

export function ControlDeck({
  modeleId,
  base,
  spec,
  qProbe,
  qMin,
  qMax,
  onChangeBase,
  onChangeSpec,
  onChangeQProbe,
  onReset,
}: ControlDeckProps) {
  const updatePalier = (idx: number, patch: Partial<PalierRemise>) => {
    const next = spec.paliers.map((p, i) => (i === idx ? { ...p, ...patch } : p));
    onChangeSpec({ paliers: next });
  };

  const addPalier = () => {
    const maxQ = spec.paliers.reduce((m, p) => Math.max(m, p.min_q), 0);
    const minPrix = spec.paliers.reduce((m, p) => Math.min(m, p.prix), base.prix);
    onChangeSpec({
      paliers: [
        ...spec.paliers,
        { min_q: maxQ + 300, prix: Math.max(1, Number((minPrix * 0.97).toFixed(2))) },
      ],
    });
  };

  const removePalier = (idx: number) => {
    if (spec.paliers.length <= 1) return;
    onChangeSpec({ paliers: spec.paliers.filter((_, i) => i !== idx) });
  };

  return (
    <aside className="rounded-xl border border-slate-200 bg-white p-5 space-y-6">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <h2 className="text-sm font-semibold text-slate-900">Paramètres du modèle</h2>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Réinitialiser
        </button>
      </div>

      {/* Paramètres communs */}
      <div className="space-y-4">
        <SliderRow
          label="Demande annuelle"
          symbol="D"
          value={base.D}
          min={100}
          max={8000}
          step={50}
          unit="u/an"
          onChange={(D) => onChangeBase({ D })}
        />
        <SliderRow
          label="Coût de passation"
          symbol="S"
          value={base.S}
          min={20}
          max={800}
          step={10}
          unit="€"
          onChange={(S) => onChangeBase({ S })}
        />
        <SliderRow
          label="Coût de possession"
          symbol="H"
          value={base.H}
          min={0.5}
          max={60}
          step={0.5}
          unit="€/u/an"
          onChange={(H) => onChangeBase({ H })}
        />
        <SliderRow
          label="Prix d'achat unitaire"
          symbol="p"
          value={base.prix}
          min={5}
          max={300}
          step={1}
          unit="€/u"
          onChange={(prix) => onChangeBase({ prix })}
        />
      </div>

      {/* Paramètres spécifiques au modèle actif */}
      {modeleId === 'backorder' && (
        <div className="border-t border-slate-100 pt-5 space-y-4">
          <h3 className="text-xs font-semibold text-slate-900">Spécifique — Backorder</h3>
          <SliderRow
            label="Coût de rupture"
            symbol="Cr"
            value={spec.cout_rupture}
            min={2}
            max={120}
            step={1}
            unit="€/u/an"
            onChange={(cout_rupture) => onChangeSpec({ cout_rupture })}
          />
        </div>
      )}

      {modeleId === 'epq' && (
        <div className="border-t border-slate-100 pt-5 space-y-4">
          <h3 className="text-xs font-semibold text-slate-900">Spécifique — Production</h3>
          <SliderRow
            label="Cadence de production"
            symbol="P"
            value={spec.taux_production}
            min={base.D + 100}
            max={Math.max(12000, base.D * 5)}
            step={100}
            unit="u/an"
            onChange={(taux_production) => onChangeSpec({ taux_production })}
          />
          <p className="text-xs text-slate-500">
            Contrainte respectée : P &gt; D (facteur 1 − D/P ={' '}
            <span className="font-mono tabular-nums text-slate-700">
              {fmtNombre(Math.max(0, 1 - base.D / Math.max(spec.taux_production, 1)), 3)}
            </span>
            ).
          </p>
        </div>
      )}

      {modeleId === 'remises' && (
        <div className="border-t border-slate-100 pt-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-900">Paliers tarifaires</h3>
            <button
              type="button"
              onClick={addPalier}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Ajouter
            </button>
          </div>
          <label className="flex items-center justify-between gap-2 text-xs text-slate-700 cursor-pointer">
            <span>Possession proportionnelle au prix</span>
            <input
              type="checkbox"
              checked={spec.h_proportionnel}
              onChange={(e) => onChangeSpec({ h_proportionnel: e.target.checked })}
              className="h-4 w-4 accent-[#1D4ED8]"
            />
          </label>
          {spec.h_proportionnel && (
            <SliderRow
              label="Taux annuel de possession"
              symbol="i"
              value={spec.taux_possession_pct}
              min={5}
              max={45}
              step={1}
              unit="%"
              onChange={(taux_possession_pct) => onChangeSpec({ taux_possession_pct })}
            />
          )}
          <div className="space-y-2">
            {spec.paliers.map((p, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
                <label className="flex items-center gap-1 text-xs text-slate-500">
                  ≥
                  <input
                    type="number"
                    min={1}
                    value={p.min_q}
                    onChange={(e) => updatePalier(idx, { min_q: Number(e.target.value) })}
                    className="w-full rounded-md border border-slate-200 px-2 py-1 font-mono tabular-nums text-xs text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                  />
                </label>
                <label className="flex items-center gap-1 text-xs text-slate-500">
                  <input
                    type="number"
                    min={0.1}
                    step={0.1}
                    value={p.prix}
                    onChange={(e) => updatePalier(idx, { prix: Number(e.target.value) })}
                    className="w-full rounded-md border border-slate-200 px-2 py-1 font-mono tabular-nums text-xs text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                  />
                  €
                </label>
                <button
                  type="button"
                  onClick={() => removePalier(idx)}
                  disabled={spec.paliers.length <= 1}
                  aria-label="Supprimer ce palier"
                  className="p-1 text-slate-400 hover:text-[#DC2626] disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {(modeleId === 'point_commande' || modeleId === 'stochastique') && (
        <div className="border-t border-slate-100 pt-5 space-y-4">
          <h3 className="text-xs font-semibold text-slate-900">
            Spécifique — Délai et aléa
          </h3>
          <SliderRow
            label="Délai d'approvisionnement"
            symbol="L"
            value={spec.L_delai_jours}
            min={1}
            max={60}
            step={1}
            unit="j"
            onChange={(L_delai_jours) => onChangeSpec({ L_delai_jours })}
          />
          <SliderRow
            label="Écart-type journalier"
            symbol="σⱼ"
            value={spec.sigma_jour}
            min={0.1}
            max={12}
            step={0.1}
            unit="u/j"
            onChange={(sigma_jour) => onChangeSpec({ sigma_jour })}
          />
          {modeleId === 'stochastique' && (
            <>
              <SliderRow
                label="Coût de pénurie unitaire"
                symbol="π"
                value={spec.cout_penurie_unite}
                min={2}
                max={120}
                step={1}
                unit="€/u"
                onChange={(cout_penurie_unite) => onChangeSpec({ cout_penurie_unite })}
              />
              <label className="flex items-center justify-between gap-2 text-xs text-slate-700 cursor-pointer">
                <span>Optimiser z* automatiquement (Hadley–Whitin)</span>
                <input
                  type="checkbox"
                  checked={spec.z_optimal_auto}
                  onChange={(e) => onChangeSpec({ z_optimal_auto: e.target.checked })}
                  className="h-4 w-4 accent-[#1D4ED8]"
                />
              </label>
            </>
          )}
          {(modeleId === 'point_commande' || !spec.z_optimal_auto) && (
            <SliderRow
              label="Niveau de service cible"
              symbol="α"
              value={spec.niveau_service * 100}
              min={70}
              max={99.5}
              step={0.5}
              unit="%"
              displayValue={`${fmtNombre(spec.niveau_service * 100, 1)} %`}
              onChange={(v) => onChangeSpec({ niveau_service: v / 100 })}
            />
          )}
        </div>
      )}

      {/* Mode d'objectif */}
      <div className="border-t border-slate-100 pt-5 space-y-2.5">
        <label className="block text-xs font-semibold text-slate-900">
          Fonction objectif
        </label>
        <select
          value={base.mode}
          onChange={(e) => onChangeBase({ mode: e.target.value as ModeObjectif })}
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
        >
          <option value="min_cout_gestion">Minimiser coût de gestion</option>
          <option value="min_cout_total">Minimiser coût total (avec achats)</option>
          <option value="max_marge">Maximiser la marge annuelle</option>
        </select>
        {base.mode === 'max_marge' && (
          <SliderRow
            label="Prix de vente unitaire"
            symbol="pv"
            value={base.prix_vente}
            min={base.prix + 1}
            max={Math.max(400, base.prix * 3)}
            step={1}
            unit="€/u"
            onChange={(prix_vente) => onChangeBase({ prix_vente })}
          />
        )}
      </div>

      {/* Point d'inspection Q */}
      <div className="border-t border-slate-100 pt-5 space-y-3">
        <SliderRow
          label="Quantité inspectée"
          symbol="Q"
          value={qProbe}
          min={Math.round(qMin)}
          max={Math.round(qMax)}
          step={1}
          unit="u"
          onChange={onChangeQProbe}
        />
        <p className="text-xs text-slate-500">
          Budget d&apos;achat annuel :{' '}
          <span className="font-mono tabular-nums text-slate-700">
            {fmtEuro(base.D * base.prix, 0)}
          </span>
        </p>
      </div>
    </aside>
  );
}
