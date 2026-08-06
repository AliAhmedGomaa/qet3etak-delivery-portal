/** Shared display helpers for the delivery portal (RTL Arabic UI). */

export function formatEgp(amount: number | null | undefined, digits = 2): string {
  const n = Number(amount);
  if (!Number.isFinite(n)) return '— ج.م';
  return `${n.toLocaleString('en-EG', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  })} ج.م`;
}

/** e.g. 04/08 3:03 م */
export function formatDateTime12(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  const period = h >= 12 ? 'م' : 'ص';
  h = h % 12 || 12;
  return `${day}/${month} ${h}:${m} ${period}`;
}

/** e.g. 04/08/2026 3:03 م */
export function formatDateTime12Full(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  const period = h >= 12 ? 'م' : 'ص';
  h = h % 12 || 12;
  return `${day}/${month}/${year} ${h}:${m} ${period}`;
}

export function itemsLabel(count: number): string {
  const n = Math.max(0, Math.floor(count || 0));
  if (n === 1) return 'صنف واحد';
  if (n === 2) return 'صنفان';
  if (n >= 3 && n <= 10) return `${n} أصناف`;
  return `${n} صنفاً`;
}
