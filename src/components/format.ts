export function fmtNombre(val: number, decimales = 1): string {
  if (!Number.isFinite(val)) return '—';
  return val.toLocaleString('fr-FR', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });
}

export function fmtEuro(val: number, decimales = 0): string {
  if (!Number.isFinite(val)) return '—';
  return `${val.toLocaleString('fr-FR', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  })} €`;
}

export function fmtScientifique(val: number): string {
  if (!Number.isFinite(val)) return '—';
  if (Math.abs(val) < 1e-10) return '0,0000';
  if (Math.abs(val) >= 0.01 && Math.abs(val) < 10000) {
    return val.toLocaleString('fr-FR', {
      minimumFractionDigits: 4,
      maximumFractionDigits: 4,
    });
  }
  return val.toExponential(2).replace('.', ',');
}
