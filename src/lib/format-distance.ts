export function formatDistance(km?: number | null): string {
  if (typeof km !== 'number' || !Number.isFinite(km))
    return '—';
  if (km < 1)
    return `${Math.round(km * 1000)} m`;
  return `${Number(km.toFixed(2))} km`;
}
