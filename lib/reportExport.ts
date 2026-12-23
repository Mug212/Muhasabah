import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { OWNER } from './about';
import { File, Paths } from 'expo-file-system';
import * as FS from 'expo-file-system/legacy';
import { redactForShare, Period } from './reportEngine';
import { loadDetail, Detail } from './reportData';
import { RATINGS } from './checkin';
import { KEYS, NAMES, fmtTime } from './prayerTimes';
import { dateKey, parseKey } from './dates';

const esc = (s: string) =>
  String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const dlabel = (k: string) => parseKey(k).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const tlabel = (ms: number) => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

const STAT: Record<string, [string, string]> = {
  on_time: ['On time', '#2F7D5B'], jamaah: ["Jama'ah", '#1B5E49'],
  late: ['Late', '#A67C00'], missed: ['Missed', '#7A74A6'],
};
const PRAYED = ['on_time', 'late', 'jamaah'];

export function summaryText(rep: any, label: string, hide: boolean) {
  const r = hide ? redactForShare(rep) : rep;
  const lines = [
    `Muhasabah · ${label}`,
    `Prayers: ${r.prayerRate}%  ·  Streak: ${r.streak} day${r.streak === 1 ? '' : 's'}`,
    `Zikr total: ${r.zikrTotal}`,
    `Good deeds: ${r.sawaabCount}`,
  ];
  if (!hide) lines.push(`Awareness notes: ${r.gunahCount} (istighfar on ${r.recovered})`);
  if (r.strongest.length) lines.push(`Strongest: ${r.strongest.join(', ')}`);
  if (r.goals.length) lines.push('', 'Gentle goals:', ...r.goals.map((g: string) => `• ${g}`));
  lines.push('', r.tone);
  return lines.join('\n');
}

function daysList(start: string, end: string) {
  const out: string[] = [];
  const tk = dateKey();
  for (const d = parseKey(start); dateKey(d) <= end && dateKey(d) <= tk; d.setDate(d.getDate() + 1)) out.push(dateKey(d));
  return out;
}

function table(head: string[], rows: string[][], cls = '') {
  if (!rows.length) return '';
  return `<table class="${cls}"><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows
    .map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;
}

function prayerConsistency(d: Detail, nDays: number) {
  const rows = KEYS.map(k => {
    const rs = d.prayers.filter(p => p.prayer === k);
    const prayed = rs.filter(p => PRAYED.includes(p.status)).length;
    const onTime = rs.filter(p => p.status === 'on_time' || p.status === 'jamaah').length;
    const jam = rs.filter(p => p.status === 'jamaah').length;
    const late = rs.filter(p => p.status === 'late').length;
    const missed = rs.filter(p => p.status === 'missed').length;
    const rate = nDays ? Math.round((prayed / nDays) * 100) : 0;
    return [NAMES[k].en, `${prayed} / ${nDays}`, String(onTime), String(jam), String(late), String(missed), `${rate}%`];
  });
  return table(['Prayer', 'Prayed', 'On time', "Jama'ah", 'Late', 'Missed', 'Rate'], rows);
}

function prayerGrid(d: Detail, days: string[]) {
  const map = new Map<string, any>();
  d.prayers.forEach(p => map.set(`${p.date}|${p.prayer}`, p));
  const rows = days.map(day => {
    const cells = KEYS.map(k => {
      const p = map.get(`${day}|${k}`);
      const due = d.due[day]?.[k];
      const dueS = due ? `<div class="s">due ${fmtTime(due)}</div>` : '';
      if (!p) return `<span class="n">–</span>${dueS}`;
      const [l, c] = STAT[p.status] ?? [p.status, '#444'];
      return `<b style="color:${c}">${l}</b>${dueS}<div class="s">logged ${tlabel(p.logged_at)}</div>`;
    });
    return [`<b>${dlabel(day)}</b>`, ...cells];
  });
  return table(['Date', ...KEYS.map(k => NAMES[k].en)], rows, 'grid');
}

function zikrSection(d: Detail, days: string[]) {
  if (!d.zikr.length) return '<p class="s">No zikr logged in this period.</p>';
  const tot = new Map<string, { count: number; target: number; days: number; met: number }>();
  d.zikr.forEach(z => {
    const t = tot.get(z.name) ?? { count: 0, target: z.target, days: 0, met: 0 };
    t.count += z.count; t.days += 1; if (z.count >= z.target) t.met += 1; t.target = z.target;
    tot.set(z.name, t);
  });
  const totals = table(['Zikr', 'Total', 'Daily target', 'Days logged', 'Target met'],
    [...tot.entries()].sort((a, b) => b[1].count - a[1].count)
      .map(([n, t]) => [esc(n), String(t.count), String(t.target), String(t.days), `${t.met} day${t.met === 1 ? '' : 's'}`]));
  const byDay = new Map<string, string[]>();
  d.zikr.forEach(z => {
    const arr = byDay.get(z.date) ?? [];
    arr.push(`${esc(z.name)} <b>${z.count}</b>${z.count >= z.target ? ' ✓' : ''}`);
    byDay.set(z.date, arr);
  });
  const daily = table(['Date', 'Counts'], days.filter(x => byDay.has(x)).map(x => [`<b>${dlabel(x)}</b>`, byDay.get(x)!.join(' &nbsp;·&nbsp; ')]));
  return totals + '<h4>Day by day</h4>' + daily;
}

function monthly(d: Detail, days: string[], hide: boolean) {
  const months = [...new Set(days.map(x => x.slice(0, 7)))];
  const rows = months.map(m => {
    const n = days.filter(x => x.startsWith(m)).length;
    const prayed = d.prayers.filter(p => p.date.startsWith(m) && PRAYED.includes(p.status)).length;
    const row = [
      parseKey(m + '-01').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
      `${Math.round((prayed / (n * 5)) * 100)}%`,
      String(d.zikr.filter(z => z.date.startsWith(m)).reduce((a, z) => a + z.count, 0)),
      String(d.sawaab.filter(s => s.date.startsWith(m)).length),
    ];
    if (!hide) { row.push(String(d.gunah.filter(g => g.date.startsWith(m)).length)); row.push(String(d.checkins.filter(c => c.date.startsWith(m)).length)); }
    return row;
  });
  return table(['Month', 'Prayer rate', 'Zikr total', 'Good deeds', ...(hide ? [] : ['Awareness', 'Reflections'])], rows);
}

export function buildHtml(rep: any, label: string, hide: boolean, detail?: Detail, period?: Period, start?: string, end?: string) {
  const r = hide ? redactForShare(rep) : rep;
  const tile = (n: string | number, l: string) =>
    `<td class="t"><div class="n2">${esc(String(n))}</div><div class="l">${esc(l)}</div></td>`;
  const tiles1 = [tile(r.prayerRate + '%', 'Prayer consistency'), tile(r.streak, 'Day streak'), tile(r.zikrTotal, 'Zikr total')];
  const tiles2 = [tile(r.sawaabCount, 'Good deeds'),
    ...(hide ? [] : [tile(r.gunahCount, 'Awareness notes'), tile(r.recovered, 'With istighfar')])];

  const list = (title: string, items: string[]) =>
    items.length ? `<h3>${title}</h3><ul>${items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : '';
  const recurring = hide ? [] : r.recurring.map(([n, c]: [string, number]) => `${n} (${c} times)`);

  let body = '';
  if (detail && start && end) {
    const days = daysList(start, end);
    const isYear = period === 'year';

    body += '<h3>Prayer consistency</h3>' + prayerConsistency(detail, days.length);
    body += isYear
      ? '<h3>Month by month</h3>' + monthly(detail, days, hide)
      : '<h3>Prayers day by day</h3><p class="s">"due" is the prayer time for your location. "logged" is when you marked it in the app.</p>' + prayerGrid(detail, days);

    body += '<h3>Zikr</h3>' + (isYear ? zikrSection(detail, []).split('<h4>')[0] : zikrSection(detail, days));

    body += "<h3>Qur'an reading</h3>";
    body += detail.quran.length
      ? `<p class="s">${detail.quranAyahs} ayahs read in this period.</p>` + table(['Date and time', 'Surah', 'Ayahs'],
          detail.quran.slice(0, isYear ? 60 : 500).map(q => [
            `<b>${dlabel(q.date)}</b><div class="s">${tlabel(q.start)}${q.end - q.start > 60000 ? ' to ' + tlabel(q.end) : ''}</div>`,
            esc(q.surah),
            q.from === q.to ? `${q.from}` : `${q.from} to ${q.to}  (${q.count})`]))
      : '<p class="s">No Qur\'an reading logged in the reader in this period.</p>';

    body += '<h3>Good deeds</h3>';
    body += detail.sawaab.length
      ? table(isYear ? ['Date', 'Category', 'Details'] : ['Date and time', 'Category', 'Details'],
          detail.sawaab.slice(0, isYear ? 60 : 500).map(s => [
            `<b>${dlabel(s.date)}</b><div class="s">${tlabel(s.logged_at)}</div>`,
            esc(s.cat ?? '–'),
            esc(s.note || s.title || '')]))
      : '<p class="s">No good deeds logged in this period.</p>';

    if (!hide) {
      body += '<h3>Awareness notes (private)</h3>';
      body += detail.gunah.length
        ? table(['Date and time', 'Category', 'Note', 'Istighfar'],
            detail.gunah.slice(0, isYear ? 60 : 500).map(g => [
              `<b>${dlabel(g.date)}</b><div class="s">${tlabel(g.logged_at)}</div>`,
              esc(g.cat ?? '–'), esc(g.note ?? ''), g.istighfar_made ? 'Yes' : '–']))
        : '<p class="s">None logged in this period.</p>';

      if (detail.checkins.length) {
        body += '<h3>Evening reflections (private)</h3>';
        body += detail.checkins.slice(0, isYear ? 30 : 400).map(c => `
          <div class="ref"><b>${dlabel(c.date)}</b>${c.rating !== null ? ` &nbsp;·&nbsp; ${RATINGS[c.rating]}` : ''}
          ${c.well ? `<div><span class="k">Shukr:</span> ${esc(c.well)}</div>` : ''}
          ${c.improve ? `<div><span class="k">To improve:</span> ${esc(c.improve)}</div>` : ''}
          ${c.intention ? `<div><span class="k">Intention:</span> ${esc(c.intention)}</div>` : ''}</div>`).join('');
      }
      if (detail.owed !== null && (detail.owed > 0 || (detail.qadaMade ?? 0) > 0)) {
        body += `<h3>Qada prayers</h3><p>Made up in this period: <b>${detail.qadaMade}</b> &nbsp;·&nbsp; Still to make up: <b>${detail.owed}</b></p>`;
      }
    }
  }

  const loc = detail?.place ? ` &nbsp;·&nbsp; ${esc(detail.place)}` : '';
  return `<html><head><meta charset="utf-8"/><style>
    body{font-family:Helvetica,Arial,sans-serif;color:#1E2B29;margin:0;font-size:12px}
    .hd{background:#0E3B38;color:#fff;padding:24px 28px}
    .bis{color:#C9A227;font-size:26px;text-align:center;margin:0 0 6px;direction:rtl;unicode-bidi:embed}
    h1{margin:0;font-size:22px} .sub{color:#F0E3B2;font-size:12px;margin-top:4px}
    .b{padding:18px 28px}
    table{border-collapse:collapse;width:100%;margin:6px 0 10px}
    th{background:#0E3B38;color:#F0E3B2;font-size:10px;text-align:left;padding:5px}
    td{border:1px solid #E9E0C9;padding:5px;font-size:10.5px;vertical-align:top}
    tr{page-break-inside:avoid}
    table.grid td{font-size:9.5px;text-align:center} table.grid td:first-child{text-align:left;white-space:nowrap}
    td.t{background:#FFFCF4;border-radius:10px;text-align:center;padding:12px 6px}
    .n2{font-size:24px;font-weight:700;color:#0E3B38} .l{font-size:10px;color:#7C8A86}
    .s{font-size:9px;color:#7C8A86} .n{color:#B5B5B5} .k{color:#7C8A86}
    h3{color:#0E3B38;margin:20px 0 4px;font-size:15px;border-bottom:2px solid #C9A227;padding-bottom:3px;page-break-after:avoid}
    h4{color:#0E3B38;margin:12px 0 2px;font-size:12px}
    li{margin:3px 0;font-size:12px}
    .ref{border:1px solid #E9E0C9;border-radius:8px;padding:8px;margin:6px 0;page-break-inside:avoid;font-size:11px}
    .tone{margin-top:18px;padding:12px;background:#F0E3B2;border-radius:10px;font-size:12px}
    .foot{margin-top:18px;text-align:center;color:#7C8A86;font-size:9px}
    .wm{position:fixed;left:0;right:0;bottom:0;text-align:center;font-size:9px;color:#7C8A86;padding:6px 0;border-top:1px solid #E9E0C9;background:#fff}
    .b{padding-bottom:40px}
  </style></head><body>
  <div class="hd"><div class="bis" dir="rtl" lang="ar">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>
  <h1>Muhasabah report</h1><div class="sub">${esc(label)}${loc}</div></div>
  <div class="b">
  <table style="border-spacing:8px;border-collapse:separate;margin:0"><tr>${tiles1.join('')}</tr></table>
  <table style="border-spacing:8px;border-collapse:separate;margin:0"><tr>${tiles2.join('')}</tr></table>
  ${list('Strongest habits', r.strongest)}
  ${list('Worth noticing', recurring)}
  ${list('Gentle goals', r.goals)}
  <div class="tone">${esc(r.tone)}</div>
  ${body}
  <div class="foot">Generated on ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} · Muhasabah</div>
  </div>
  <div class="wm">© ${new Date().getFullYear()} ${esc(OWNER.name)} &nbsp;·&nbsp; ${esc(OWNER.email)} &nbsp;·&nbsp; ${esc(OWNER.rights)}</div>
  </body></html>`;
}

export async function exportPdf(
  rep: any, label: string, hide: boolean,
  opts?: { period: Period; start: string; end: string },
) {
  const detail = opts ? await loadDetail(opts.start, opts.end, hide) : undefined;
  const html = buildHtml(rep, label, hide, detail, opts?.period, opts?.start, opts?.end);
  const share = (uri: string) =>
    Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Muhasabah report' });

  let uri: string | null = null;
  try { uri = (await Print.printToFileAsync({ html })).uri; } catch {}

  if (uri && (await Sharing.isAvailableAsync())) {
    // 1) copy into the cache folder, then share the copy
    try {
      const dest = new File(Paths.cache, 'Muhasabah-report.pdf');
      if (dest.exists) dest.delete();
      await new File(uri).copy(dest);
      await share(dest.uri);
      return;
    } catch {}
    // 2) same idea with the older file API
    try {
      const to = `${FS.cacheDirectory}Muhasabah-report.pdf`;
      await FS.copyAsync({ from: uri, to });
      await share(to);
      return;
    } catch {}
    // 3) share the original file directly
    try { await share(uri); return; } catch {}
  }
  // Last resort: print preview, where you can choose "Save as PDF"
  await Print.printAsync({ html });
}
