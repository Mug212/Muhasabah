// Pure functions: easy to unit test, no DB access.
export type Period = 'day' | 'week' | 'month' | 'year';

export interface RangeData {
  prayers: { date: string; prayer: string; status: string }[];
  zikr: { item_id: number; date: string; count: number }[];
  sawaab: { date: string; category_id: number | null; title: string }[];
  gunah: { date: string; category_id: number | null; istighfar_made: number }[];
}

const FARD = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const PRAYED = ['on_time', 'late', 'jamaah'];

export function daysBetween(start: string, end: string) {
  return Math.round((+new Date(end) - +new Date(start)) / 86400000) + 1;
}

export function buildReport(period: Period, start: string, end: string, data: RangeData, catNames: Record<number, string>) {
  const days = daysBetween(start, end);
  const fard = data.prayers.filter(p => FARD.includes(p.prayer));
  const prayed = fard.filter(p => PRAYED.includes(p.status)).length;
  const onTime = fard.filter(p => ['on_time', 'jamaah'].includes(p.status)).length;
  const jamaah = fard.filter(p => p.status === 'jamaah').length;
  const prayerRate = Math.round((prayed / (days * 5)) * 100);

  // per-day completion for heatmap (0..5)
  const perDay: Record<string, number> = {};
  fard.forEach(p => { if (PRAYED.includes(p.status)) perDay[p.date] = (perDay[p.date] ?? 0) + 1; });

  // streak: consecutive days (ending at `end`) with all 5 prayed
  let streak = 0;
  for (let i = 0; i < days; i++) {
    const d = new Date(end); d.setDate(d.getDate() - i);
    if ((perDay[d.toISOString().slice(0, 10)] ?? 0) === 5) streak++; else break;
  }

  const zikrTotal = data.zikr.reduce((s, z) => s + z.count, 0);
  const sawaabCount = data.sawaab.length;
  const gunahCount = data.gunah.length;
  const recovered = data.gunah.filter(g => g.istighfar_made).length;
  const balance = sawaabCount + gunahCount === 0 ? null : Math.round((sawaabCount / (sawaabCount + gunahCount)) * 100);

  const tally = (rows: { category_id: number | null }[]) => {
    const m: Record<string, number> = {};
    rows.forEach(r => { const n = catNames[r.category_id ?? -1] ?? 'Other'; m[n] = (m[n] ?? 0) + 1; });
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  };
  const recurring = tally(data.gunah).filter(([, n]) => n >= (period === 'day' ? 1 : 2));
  const strongestGood = tally(data.sawaab)[0]?.[0];

  const strongest: string[] = [];
  if (prayerRate >= 80) strongest.push('Prayer consistency');
  if (jamaah >= days) strongest.push('Praying in jama\'ah');
  if (zikrTotal > 0) strongest.push('Regular remembrance (zikr)');
  if (strongestGood) strongest.push(strongestGood);

  const goals: string[] = [];
  const weakest = FARD.map(p => [p, fard.filter(x => x.prayer === p && PRAYED.includes(x.status)).length] as const)
    .sort((a, b) => a[1] - b[1])[0];
  if (prayerRate < 100 && weakest) goals.push(`Gently focus on ${weakest[0]} this coming ${period === 'day' ? 'day' : period}.`);
  if (recurring[0]) goals.push(`Notice what triggers "${recurring[0][0]}" and plan one small alternative.`);
  if (recovered < gunahCount) goals.push('Try making istighfar right after a slip, even a short one.');
  if (goals.length === 0) goals.push('Keep going. Consistency is the goal, not perfection.');

  const tone = prayerRate >= 80
    ? 'You showed up well this period. May it be accepted.'
    : 'Every return counts. Today is a fresh start.';

  return {
    period, start, end, prayerRate, onTime, jamaah, streak, zikrTotal,
    sawaabCount, gunahCount, recovered, balance, perDay,
    strongest, recurring: recurring.slice(0, 3), goals: goals.slice(0, 3), tone,
  };
}

// Redacts sensitive data for sharing.
export function redactForShare<T extends ReturnType<typeof buildReport>>(r: T): T {
  return { ...r, gunahCount: 0, recovered: 0, recurring: [], balance: null,
    goals: r.goals.filter(g => !/slip|triggers/i.test(g)) };
}
