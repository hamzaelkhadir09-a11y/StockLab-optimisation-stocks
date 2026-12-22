import type { PointBenchmark } from '../optimisation_stock/analyse';
import type { SolveurId } from '../optimisation_stock/config';
import { fmtNombre } from './format';

export const COULEURS_SOLVEURS: Record<SolveurId, string> = {
  grid: '#1D4ED8',
  gradient: '#D97706',
  dichotomie: '#059669',
  genetique: '#7C3AED',
};

interface ConvergenceChartProps {
  resultats: PointBenchmark[];
  qTheorique: number;
  stepLimit?: number | null;
}

const W = 760;
const H = 260;
const PAD = { top: 22, right: 24, bottom: 38, left: 66 };
const IW = W - PAD.left - PAD.right;
const IH = H - PAD.top - PAD.bottom;

export function ConvergenceChart({ resultats, qTheorique, stepLimit }: ConvergenceChartProps) {
  const maxLen = Math.max(
    1,
    ...resultats.map((r) => Math.min(r.resultat.historique.length, 60))
  );
  const shownLen = stepLimit !== undefined && stepLimit !== null ? Math.max(1, stepLimit) : maxLen;

  const yMin = -4;
  const yMax = 2.6;

  const sx = (step: number) => PAD.left + (step / Math.max(1, maxLen - 1)) * IW;
  const sy = (logErr: number) => {
    const c = Math.min(Math.max(logErr, yMin), yMax);
    return PAD.top + IH - ((c - yMin) / (yMax - yMin)) * IH;
  };

  const toLogErr = (q: number) => {
    const rel = Math.abs(q - qTheorique) / Math.max(qTheorique, 1e-9);
    const pct = Math.max(rel * 100, 1e-4);
    return Math.log10(pct);
  };

  const yLabels = [
    { val: 2, label: '100 %' },
    { val: 0, label: '1 %' },
    { val: -2, label: '0,01 %' },
    { val: -4, label: '0,0001 %' },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          {resultats.map((r) => (
            <span key={r.resultat.id} className="inline-flex items-center gap-1.5">
              <span
                className="h-0.5 w-4 rounded"
                style={{ backgroundColor: COULEURS_SOLVEURS[r.resultat.id] }}
              />
              {r.resultat.nom}
            </span>
          ))}
        </div>
        <span className="font-mono tabular-nums text-slate-500">
          Erreur relative |Q_k − Q*| / Q* (échelle log)
        </span>
      </div>

      <div className="w-full overflow-hidden rounded-lg border border-slate-200 bg-white">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Courbes de convergence des solveurs">
          {yLabels.map((l) => (
            <g key={l.val}>
              <line
                x1={PAD.left}
                y1={sy(l.val)}
                x2={W - PAD.right}
                y2={sy(l.val)}
                stroke="#E2E8F0"
                strokeWidth="1"
              />
              <text
                x={PAD.left - 8}
                y={sy(l.val) + 4}
                textAnchor="end"
                className="fill-slate-500 font-mono text-[10px]"
              >
                {l.label}
              </text>
            </g>
          ))}

          {resultats.map((r) => {
            const hist = r.resultat.historique.slice(0, Math.min(shownLen, 60));
            if (hist.length === 0) return null;
            const d = hist
              .map((h, idx) => `${idx === 0 ? 'M' : 'L'}${sx(idx).toFixed(1)},${sy(toLogErr(h.Q)).toFixed(1)}`)
              .join(' ');
            const last = hist[hist.length - 1];
            const color = COULEURS_SOLVEURS[r.resultat.id];
            return (
              <g key={r.resultat.id}>
                <path
                  d={d}
                  fill="none"
                  stroke={color}
                  strokeWidth="2.1"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                <circle
                  cx={sx(hist.length - 1)}
                  cy={sy(toLogErr(last.Q))}
                  r="4"
                  fill={color}
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
              </g>
            );
          })}

          {[0, Math.floor(maxLen * 0.25), Math.floor(maxLen * 0.5), Math.floor(maxLen * 0.75), maxLen - 1].map(
            (s, i) => (
              <text
                key={i}
                x={sx(s)}
                y={PAD.top + IH + 18}
                textAnchor="middle"
                className="fill-slate-500 font-mono text-[10px]"
              >
                {fmtNombre(s + 1, 0)}
              </text>
            )
          )}
          <text
            x={PAD.left + IW / 2}
            y={H - 8}
            textAnchor="middle"
            className="fill-slate-600 text-[11px] font-medium"
          >
            Étape enregistrée
          </text>
        </svg>
      </div>
    </div>
  );
}
