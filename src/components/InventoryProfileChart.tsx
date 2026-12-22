import type { ParametresBase, ParametresSpecifiques } from '../optimisation_stock/config';
import type { ModeleStock } from '../optimisation_stock/modeles';
import { calculerPointCommande } from '../optimisation_stock/modeles/pointCommande';
import { resoudreHadleyWhitin } from '../optimisation_stock/modeles/stochastique';
import { fmtNombre } from './format';

interface InventoryProfileChartProps {
  modele: ModeleStock;
  base: ParametresBase;
  spec: ParametresSpecifiques;
  qStar: number;
}

const W = 760;
const H = 260;
const PAD = { top: 24, right: 24, bottom: 38, left: 60 };
const IW = W - PAD.left - PAD.right;
const IH = H - PAD.top - PAD.bottom;

export function InventoryProfileChart({
  modele,
  base,
  spec,
  qStar,
}: InventoryProfileChartProps) {
  const cycles = 3;
  const cycleJours = (qStar / Math.max(base.D, 1e-6)) * spec.jours_par_an;
  const totalJours = cycleJours * cycles;

  let iMax = qStar;
  let iMin = 0;
  let ss = 0;
  let rop: number | null = null;
  let prodRatio = 0;

  if (modele.id === 'backorder') {
    const cr = Math.max(spec.cout_rupture, 1e-6);
    iMax = qStar * (cr / (base.H + cr));
    iMin = -qStar * (base.H / (base.H + cr));
  } else if (modele.id === 'epq') {
    const alpha = Math.max(0.05, 1 - base.D / Math.max(spec.taux_production, base.D + 1));
    iMax = qStar * alpha;
    prodRatio = Math.min(0.9, base.D / Math.max(spec.taux_production, base.D + 1));
  } else if (modele.id === 'point_commande') {
    const pc = calculerPointCommande(base.D, spec);
    ss = pc.stockSecurite;
    rop = pc.pointCommande;
    iMax = qStar + ss;
  } else if (modele.id === 'stochastique') {
    const st = resoudreHadleyWhitin(base.D, base.S, base.H, spec);
    ss = st.stockSecurite;
    rop = st.pointCommande;
    iMax = qStar + ss;
  }

  const yMin = Math.min(0, iMin * 1.15);
  const yMax = Math.max(iMax * 1.12, 10);
  const sx = (t: number) => PAD.left + (t / totalJours) * IW;
  const sy = (level: number) => PAD.top + IH - ((level - yMin) / (yMax - yMin)) * IH;

  const pts: string[] = [];
  for (let c = 0; c < cycles; c++) {
    const t0 = c * cycleJours;
    const t1 = (c + 1) * cycleJours;
    if (modele.id === 'epq') {
      const tPeak = t0 + cycleJours * prodRatio;
      pts.push(`${c === 0 ? 'M' : 'L'}${sx(t0).toFixed(1)},${sy(0).toFixed(1)}`);
      pts.push(`L${sx(tPeak).toFixed(1)},${sy(iMax).toFixed(1)}`);
      pts.push(`L${sx(t1).toFixed(1)},${sy(0).toFixed(1)}`);
    } else if (modele.id === 'backorder') {
      pts.push(`${c === 0 ? 'M' : 'L'}${sx(t0).toFixed(1)},${sy(iMax).toFixed(1)}`);
      pts.push(`L${sx(t1).toFixed(1)},${sy(iMin).toFixed(1)}`);
      pts.push(`L${sx(t1).toFixed(1)},${sy(iMax).toFixed(1)}`);
    } else {
      pts.push(`${c === 0 ? 'M' : 'L'}${sx(t0).toFixed(1)},${sy(qStar + ss).toFixed(1)}`);
      pts.push(`L${sx(t1).toFixed(1)},${sy(ss).toFixed(1)}`);
      pts.push(`L${sx(t1).toFixed(1)},${sy(qStar + ss).toFixed(1)}`);
    }
  }

  const areaPath =
    modele.id === 'backorder'
      ? ''
      : `${pts.join(' ')} L${sx(totalJours).toFixed(1)},${sy(0).toFixed(1)} L${sx(0).toFixed(1)},${sy(0).toFixed(1)} Z`;

  const yTicks = [yMin, yMin + (yMax - yMin) * 0.5, yMax];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-900">
            <span className="h-0.5 w-4 rounded bg-[#1D4ED8]" />
            Niveau de stock I(t)
          </span>
          {ss > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-4 rounded-sm bg-[#059669]/20 border border-[#059669]/40" />
              Stock de sécurité ({fmtNombre(ss, 1)} u)
            </span>
          )}
          {rop !== null && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded bg-[#D97706]" />
              Point de commande R ({fmtNombre(rop, 1)} u)
            </span>
          )}
          {modele.id === 'backorder' && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-4 rounded-sm bg-[#DC2626]/15 border border-[#DC2626]/40" />
              Zone de rupture (max {fmtNombre(Math.abs(iMin), 1)} u)
            </span>
          )}
        </div>
        <span className="font-mono tabular-nums text-slate-700">
          3 cycles · T* = {fmtNombre(cycleJours, 1)} j
        </span>
      </div>

      <div className="w-full overflow-hidden rounded-lg border border-slate-200 bg-white">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Profil temporel du stock">
          {/* Zone de sécurité */}
          {ss > 0 && (
            <rect
              x={PAD.left}
              y={sy(ss)}
              width={IW}
              height={Math.max(0, sy(0) - sy(ss))}
              fill="#059669"
              opacity="0.1"
            />
          )}

          {/* Zone de rupture (backorder) */}
          {modele.id === 'backorder' && (
            <rect
              x={PAD.left}
              y={sy(0)}
              width={IW}
              height={Math.max(0, sy(yMin) - sy(0))}
              fill="#DC2626"
              opacity="0.07"
            />
          )}

          {/* Grille Y */}
          {yTicks.map((t, idx) => (
            <g key={idx}>
              <line
                x1={PAD.left}
                y1={sy(t)}
                x2={W - PAD.right}
                y2={sy(t)}
                stroke="#E2E8F0"
                strokeWidth="1"
              />
              <text
                x={PAD.left - 8}
                y={sy(t) + 4}
                textAnchor="end"
                className="fill-slate-500 font-mono text-[10px]"
              >
                {Math.round(t)}
              </text>
            </g>
          ))}

          {/* Ligne zéro */}
          <line
            x1={PAD.left}
            y1={sy(0)}
            x2={W - PAD.right}
            y2={sy(0)}
            stroke="#0F172A"
            strokeWidth="1.1"
            opacity="0.4"
          />

          {/* Remplissage discret */}
          {areaPath && <path d={areaPath} fill="#1D4ED8" opacity="0.06" />}

          {/* Trajectoire */}
          <path
            d={pts.join(' ')}
            fill="none"
            stroke="#1D4ED8"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />

          {/* Point de commande R */}
          {rop !== null && rop <= yMax && (
            <g>
              <line
                x1={PAD.left}
                y1={sy(rop)}
                x2={W - PAD.right}
                y2={sy(rop)}
                stroke="#D97706"
                strokeWidth="1.4"
                strokeDasharray="5 4"
              />
              <text
                x={W - PAD.right - 6}
                y={sy(rop) - 6}
                textAnchor="end"
                className="fill-[#B45309] font-mono text-[10px] font-semibold"
              >
                R = {fmtNombre(rop, 1)} u
              </text>
            </g>
          )}

          {/* Repères cycles X */}
          {[0, 1, 2, 3].map((c) => {
            const x = sx(c * cycleJours);
            return (
              <text
                key={c}
                x={x}
                y={PAD.top + IH + 18}
                textAnchor="middle"
                className="fill-slate-500 font-mono text-[10px]"
              >
                {Math.round(c * cycleJours)} j
              </text>
            );
          })}
          <text
            x={PAD.left + IW / 2}
            y={H - 8}
            textAnchor="middle"
            className="fill-slate-600 text-[11px] font-medium"
          >
            Temps (jours)
          </text>
        </svg>
      </div>
    </div>
  );
}
