/** People and soldiers are kept in thousands. Shown the way a player reads them: 850, 34.4k, 6.8M, 1.2B. */
export function headcount(k) {
  const a = Math.abs(Number(k) || 0), sign = k < 0 ? '−' : '';
  if (a >= 999950) return `${sign}${(a / 1e6).toFixed(1)}B`;
  if (a >= 999.5) return `${sign}${(a / 1000).toFixed(1)}M`;
  return `${sign}${a >= 100 ? Math.round(a) : Math.round(a * 10) / 10}k`;
}
