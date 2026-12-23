import type { Period } from './reportEngine';

export const dateKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const parseKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};

export function rangeFor(period: Period, anchor: Date) {
  const a = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate(), 12);
  let s = new Date(a), e = new Date(a);
  if (period === 'week') {
    const off = (a.getDay() + 6) % 7; // week starts Monday
    s.setDate(a.getDate() - off);
    e = new Date(s); e.setDate(s.getDate() + 6);
  }
  if (period === 'month') {
    s = new Date(a.getFullYear(), a.getMonth(), 1, 12);
    e = new Date(a.getFullYear(), a.getMonth() + 1, 0, 12);
  }
  if (period === 'year') {
    s = new Date(a.getFullYear(), 0, 1, 12);
    e = new Date(a.getFullYear(), 11, 31, 12);
  }
  return { start: dateKey(s), end: dateKey(e) };
}

export function shift(anchor: Date, period: Period, dir: 1 | -1) {
  const a = new Date(anchor);
  if (period === 'day') a.setDate(a.getDate() + dir);
  if (period === 'week') a.setDate(a.getDate() + 7 * dir);
  if (period === 'month') { a.setDate(1); a.setMonth(a.getMonth() + dir); }
  if (period === 'year') { a.setDate(1); a.setFullYear(a.getFullYear() + dir); }
  return a;
}

export function labelFor(period: Period, start: string, end: string) {
  const f = (k: string, o: Intl.DateTimeFormatOptions) => parseKey(k).toLocaleDateString('en-GB', o);
  if (period === 'day') return f(start, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  if (period === 'week') return `${f(start, { day: 'numeric', month: 'short' })} – ${f(end, { day: 'numeric', month: 'short', year: 'numeric' })}`;
  if (period === 'month') return f(start, { month: 'long', year: 'numeric' });
  return String(parseKey(start).getFullYear());
}
