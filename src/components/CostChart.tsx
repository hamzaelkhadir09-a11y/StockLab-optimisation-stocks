import { useMemo, useState } from 'react';
import type { PointCourbe } from '../optimisation_stock/analyse';
import type { ParametresSpecifiques } from '../optimisation_stock/config';
import type { ModeleStock } from '../optimisation_stock/modeles';
import { fmtEuro, fmtNombre, fmtScientifique } from './format';

export type ModeGraphique = 'cout' | 'derivee1' | 'derivee2';

interface CostChartProps {
  points: PointCourbe[];
  modele: ModeleStock;
  spec: ParametresSpecifiques;
  qStar: number;
  qProbe: number;
  onSelectQ: (q: number) => void;
  mode: ModeGraphique;
  solverMarker?: { label: string; Q: number; color: string } | null;
}

const W = 760;
const H = 320;
const PAD = { top: 24, right: 24, bottom: 42, left: 72 };
const IW = W - PAD.left - PAD.right;
const IH = H - PAD.top - PAD.bottom;

export function CostChart({
  points,
  modele,
  spec,
  qStar,
  qProbe,
  onSelectQ,
  mode,
  solverMarker,
}: CostChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const chart = useMemo(() => {
    if (points.length < 2) return null;
    const xMin = points[0].Q;
    const xMax = points[points.length - 1].Q;

    let yValues: number[] = [];
    if (mode === 'cout') {
      const totals = points.map((p) => p.cout);
      const med = [...totals].sort((a, b) => a - b)[Math.floor(totals.length * 0.5)];
      const minT = Math.min(...totals);
      const cap =
        modele.id === 'remises'
          ? Math.max(...totals) * 1.02
          : Math.min(Math.max(...totals), Math.max(minT * 2.1, med * 1.6));
      yValues = [modele.id === 'remises' ? minT * 0.96 : 0, cap];
    } else if (mode === 'derivee1') {
      const d1 = points.map((p) => p.derivee1);
      const sorted = [...d1].sort((a, b) => a - b);
      const low = Math.max(sorted[Math.floor(sorted.length * 0.08)], -80);
      const high = Math.min(sorted[sorted.length - 1] * 1.15, 80);
      const bound = Math.max(Math.abs(low), Math.abs(high), 5);
      yValues = [-bound * 0.85, Math.max(high, bound * 0.45)];
    } else {
      const d2 = points.map((p) => p.derivee2);
      const sorted = [...d2].sort((a, b) => a - b);
      const p85 = sorted[Math.floor(sorted.length * 0.85)];
      yValues = [0, Math.max(p85 * 1.4, 0.05)];
    }

    const yMin = yValues[0];
    const yMax = Math.max(yValues[1], yMin + 1e-6);

    const sx = (q: number) => PAD.left + ((q - xMin) / (xMax - xMin)) * IW;
    const sy = (v: number) => {
      const clamped = Math.min(Math.max(v, yMin), yMax);
      return PAD.top + IH - ((clamped - yMin) / (yMax - yMin)) * IH;
    };

    const buildPath = (fn: (p: PointCourbe) => number) => {
      const segments: string[] = [];
      let prevV: number | null = null;
      points.forEach((p, idx) => {
        const v = fn(p);
        const x = sx(p.Q);
        const y = sy(v);
        const jump =
          mode === 'cout' &&
          modele.id === 'remises' &&
          prevV !== null &&
          Math.abs(v - prevV) > (yMax - yMin) * 0.09;
        segments.push(`${idx === 0 || jump ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
        prevV = v;
      });
      return segments.join(' ');
    };

    const yTicks = Array.from({ length: 5 }, (_, i) => yMin + ((yMax - yMin) * i) / 4);
    const xTicks = Array.from({ length: 6 }, (_, i) => xMin + ((xMax - xMin) * i) / 5);

    const starPoint = points.reduce((best, p) =>
      Math.abs(p.Q - qStar) < Math.abs(best.Q - qStar) ? p : best
    );
    const probePoint = points.reduce((best, p) =>
      Math.abs(p.Q - qProbe) < Math.abs(best.Q - qProbe) ? p : best
    );

    return {
      xMin,
      xMax,
      yMin,
      yMax,
      sx,
      sy,
      yTicks,
      xTicks,
      starPoint,
      probePoint,
      pathMain:
        mode === 'cout'
          ? buildPath((p) => p.cout)
          : mode === 'derivee1'
            ? buildPath((p) => p.derivee1)
            : buildPath((p) => p.derivee2),
      pathCommande: mode === 'cout' && modele.id !== 'remises' ? buildPath((p) => p.commande) : null,
      pathPossession:
        mode === 'cout' && modele.id !== 'remises' ? buildPath((p) => p.possession) : null,
      pathPenurie:
        mode === 'cout' && modele.id !== 'remises' && points.some((p) => p.penurie > 0.5)
          ? buildPath((p) => p.penurie)
          : null,
    };
  }, [points, mode, modele.id, qStar, qProbe]);

  if (!chart) return null;

  const activePoint = hoverIdx !== null ? points[hoverIdx] : chart.probePoint;
  const activeValue =
    mode === 'cout'
      ? activePoint.cout
      : mode === 'derivee1'
        ? activePoint.derivee1
        : activePoint.derivee2;

  const handlePointer = (e: React.MouseEvent<SVGSVGElement>, commit = false) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * W;
    const ratio = (relX - PAD.left) / IW;
    if (ratio < 0 || ratio > 1) {
      if (!commit) setHoverIdx(null);
      return;
    }
    const idx = Math.min(
      points.length - 1,
      Math.max(0, Math.round(ratio * (points.length - 1)))
    );
    setHoverIdx(idx);
    if (commit) onSelectQ(points[idx].Q);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          {mode === 'cout' && (
            <>
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-900">
                <span className="h-0.5 w-4 rounded bg-[#1D4ED8]" />
                {modele.id === 'remises' ? 'Coût total C(Q)' : 'Coût de gestion C(Q)'}
              </span>
              {chart.pathCommande && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-0.5 w-4 rounded bg-[#DC2626] opacity-80" />
                  Passation (D·S)/Q
                </span>
              )}
              {chart.pathPossession && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-0.5 w-4 rounded bg-[#D97706]" />
                  Possession
                </span>
              )}
              {chart.pathPenurie && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-0.5 w-4 rounded bg-[#7C3AED]" />
                  Pénurie
                </span>
              )}
            </>
          )}
          {mode === 'derivee1' && (
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-900">
              <span className="h-0.5 w-4 rounded bg-[#1D4ED8]" />
              Dérivée première C&apos;(Q) — racine à y = 0
            </span>
          )}
          {mode === 'derivee2' && (
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-900">
              <span className="h-0.5 w-4 rounded bg-[#059669]" />
              Dérivée seconde C&apos;&apos;(Q) &gt; 0 (convexité stricte)
            </span>
          )}
        </div>
        <div className="font-mono tabular-nums text-slate-700">
          Q = {fmtNombre(activePoint.Q, 1)} u ·{' '}
          {mode === 'cout'
            ? `C = ${fmtEuro(activeValue, 0)}`
            : mode === 'derivee1'
              ? `C' = ${fmtScientifique(activeValue)}`
              : `C'' = ${fmtScientifique(activeValue)}`}
        </div>
      </div>

      <div className="relative w-full overflow-hidden rounded-lg border border-slate-200 bg-white">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full select-none cursor-crosshair"
          onMouseMove={(e) => handlePointer(e, false)}
          onMouseLeave={() => setHoverIdx(null)}
          onClick={(e) => handlePointer(e, true)}
          role="img"
          aria-label="Courbe mathématique d'optimisation de stock"
        >
          {/* Grille horizontale */}
          {chart.yTicks.map((t, i) => {
            const y = chart.sy(t);
            return (
              <g key={i}>
                <line
                  x1={PAD.left}
                  y1={y}
                  x2={W - PAD.right}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                />
                <text
                  x={PAD.left - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 font-mono text-[10px]"
                >
                  {mode === 'cout' ? fmtEuro(t, 0) : fmtScientifique(t)}
                </text>
              </g>
            );
          })}

          {/* Axe zéro si dérivée première */}
          {mode === 'derivee1' && chart.yMin < 0 && chart.yMax > 0 && (
            <line
              x1={PAD.left}
              y1={chart.sy(0)}
              x2={W - PAD.right}
              y2={chart.sy(0)}
              stroke="#0F172A"
              strokeWidth="1.2"
              strokeDasharray="4 3"
              opacity="0.5"
            />
          )}

          {/* Graduations X */}
          {chart.xTicks.map((t, i) => {
            const x = chart.sx(t);
            return (
              <g key={i}>
                <line
                  x1={x}
                  y1={PAD.top + IH}
                  x2={x}
                  y2={PAD.top + IH + 5}
                  stroke="#94A3B8"
                  strokeWidth="1"
                />
                <text
                  x={x}
                  y={PAD.top + IH + 18}
                  textAnchor="middle"
                  className="fill-slate-500 font-mono text-[10px]"
                >
                  {Math.round(t)}
                </text>
              </g>
            );
          })}
          <text
            x={PAD.left + IW / 2}
            y={H - 8}
            textAnchor="middle"
            className="fill-slate-600 text-[11px] font-medium"
          >
            Quantité commandée Q (unités)
          </text>

          {/* Seuils de paliers pour remises */}
          {modele.id === 'remises' &&
            spec.paliers.map((p, idx) => {
              if (p.min_q <= chart.xMin || p.min_q >= chart.xMax) return null;
              const x = chart.sx(p.min_q);
              return (
                <g key={idx}>
                  <line
                    x1={x}
                    y1={PAD.top}
                    x2={x}
                    y2={PAD.top + IH}
                    stroke="#94A3B8"
                    strokeDasharray="2 3"
                    strokeWidth="1"
                  />
                  <text
                    x={x + 4}
                    y={PAD.top + 12}
                    className="fill-slate-500 font-mono text-[9.5px]"
                  >
                    {p.min_q}u ({p.prix.toFixed(1)}€)
                  </text>
                </g>
              );
            })}

          {/* Courbes secondaires */}
          {chart.pathCommande && (
            <path
              d={chart.pathCommande}
              fill="none"
              stroke="#DC2626"
              strokeWidth="1.6"
              strokeDasharray="5 3"
              opacity="0.75"
            />
          )}
          {chart.pathPossession && (
            <path
              d={chart.pathPossession}
              fill="none"
              stroke="#D97706"
              strokeWidth="1.6"
              strokeDasharray="5 3"
              opacity="0.85"
            />
          )}
          {chart.pathPenurie && (
            <path
              d={chart.pathPenurie}
              fill="none"
              stroke="#7C3AED"
              strokeWidth="1.6"
              strokeDasharray="3 3"
              opacity="0.85"
            />
          )}

          {/* Courbe principale */}
          <path
            d={chart.pathMain}
            fill="none"
            stroke={mode === 'derivee2' ? '#059669' : '#1D4ED8'}
            strokeWidth="2.4"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* Ligne verticale Q* théorique */}
          {qStar >= chart.xMin && qStar <= chart.xMax && (
            <g>
              <line
                x1={chart.sx(qStar)}
                y1={PAD.top}
                x2={chart.sx(qStar)}
                y2={PAD.top + IH}
                stroke="#059669"
                strokeWidth="1.4"
                strokeDasharray="4 4"
              />
              <circle
                cx={chart.sx(qStar)}
                cy={chart.sy(
                  mode === 'cout'
                    ? chart.starPoint.cout
                    : mode === 'derivee1'
                      ? chart.starPoint.derivee1
                      : chart.starPoint.derivee2
                )}
                r="5.5"
                fill="#059669"
                stroke="#FFFFFF"
                strokeWidth="2"
              />
              <rect
                x={Math.min(chart.sx(qStar) + 8, W - PAD.right - 98)}
                y={PAD.top + 4}
                width="92"
                height="20"
                rx="4"
                fill="#ECFDF5"
                stroke="#A7F3D0"
              />
              <text
                x={Math.min(chart.sx(qStar) + 14, W - PAD.right - 92)}
                y={PAD.top + 17.5}
                className="fill-[#065F46] font-mono text-[10px] font-semibold"
              >
                Q* = {fmtNombre(qStar, 1)}
              </text>
            </g>
          )}

          {/* Marqueur solveur animé optionnel */}
          {solverMarker && solverMarker.Q >= chart.xMin && solverMarker.Q <= chart.xMax && (
            <g>
              <circle
                cx={chart.sx(solverMarker.Q)}
                cy={chart.sy(
                  points.reduce((best, p) =>
                    Math.abs(p.Q - solverMarker.Q) < Math.abs(best.Q - solverMarker.Q) ? p : best
                  ).cout
                )}
                r="6"
                fill={solverMarker.color}
                stroke="#FFFFFF"
                strokeWidth="2"
              />
            </g>
          )}

          {/* Curseur d'inspection */}
          <g>
            <line
              x1={chart.sx(activePoint.Q)}
              y1={PAD.top}
              x2={chart.sx(activePoint.Q)}
              y2={PAD.top + IH}
              stroke="#64748B"
              strokeWidth="1"
              opacity="0.55"
            />
            <circle
              cx={chart.sx(activePoint.Q)}
              cy={chart.sy(activeValue)}
              r="4.5"
              fill="#0F172A"
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />
          </g>
        </svg>
      </div>
      <p className="text-xs text-slate-500">
        Cliquez sur la courbe pour déplacer le point d&apos;inspection Q et vérifier les valeurs
        de C(Q), C&apos;(Q) et C&apos;&apos;(Q).
      </p>
    </div>
  );
}
