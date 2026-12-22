import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { redactForShare } from './reportEngine';

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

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

export function buildHtml(rep: any, label: string, hide: boolean) {
  const r = hide ? redactForShare(rep) : rep;
  const tile = (n: string | number, l: string) =>
    `<div class="t"><div class="n">${esc(String(n))}</div><div class="l">${esc(l)}</div></div>`;
  const tiles = [
    tile(r.prayerRate + '%', 'Prayer consistency'),
    tile(r.streak, 'Day streak'),
    tile(r.zikrTotal, 'Zikr total'),
    tile(r.sawaabCount, 'Good deeds'),
    ...(hide ? [] : [tile(r.gunahCount, 'Awareness notes'), tile(r.recovered, 'With istighfar')]),
  ].join('');
  const list = (title: string, items: string[]) =>
    items.length ? `<h3>${title}</h3><ul>${items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : '';
  const recurring = hide ? [] : r.recurring.map(([n, c]: [string, number]) => `${n} (${c} times)`);
  return `<html><head><meta charset="utf-8"/><style>
    body{font-family:Helvetica,Arial,sans-serif;color:#1E2B29;margin:0}
    .hd{background:#0E3B38;color:#fff;padding:28px 32px}
    .bis{color:#C9A227;font-size:26px;text-align:center;margin:0 0 6px}
    h1{margin:0;font-size:22px} .sub{color:#F0E3B2;font-size:13px;margin-top:4px}
    .b{padding:24px 32px} .g{display:flex;flex-wrap:wrap;gap:12px}
    .t{width:30%;background:#FFFCF4;border:1px solid #E9E0C9;border-radius:12px;padding:14px}
    .n{font-size:26px;font-weight:700;color:#0E3B38} .l{font-size:12px;color:#7C8A86}
    h3{color:#0E3B38;margin:22px 0 6px} li{margin:4px 0;font-size:14px}
    .tone{margin-top:24px;padding:14px;background:#F0E3B2;border-radius:12px;font-size:14px}
  </style></head><body>
  <div class="hd"><div class="bis">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>
  <h1>Muhasabah report</h1><div class="sub">${esc(label)}</div></div>
  <div class="b"><div class="g">${tiles}</div>
  ${list('Strongest habits', r.strongest)}
  ${list('Worth noticing', recurring)}
  ${list('Gentle goals', r.goals)}
  <div class="tone">${esc(r.tone)}</div></div></body></html>`;
}

export async function exportPdf(rep: any, label: string, hide: boolean) {
  const html = buildHtml(rep, label, hide);
  try {
    const { uri } = await Print.printToFileAsync({ html });
    // Android can't share the print file directly, so copy it into the cache folder first
    const dest = new File(Paths.cache, 'Muhasabah-report.pdf');
    if (dest.exists) dest.delete();
    new File(uri).copy(dest);
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(dest.uri, {
        mimeType: 'application/pdf',
        UTI: 'com.adobe.pdf',
        dialogTitle: 'Muhasabah report',
      });
      return;
    }
  } catch (e) {
    // fall through to the system print dialog
  }
  // Fallback: opens the print preview, where you can choose "Save as PDF"
  await Print.printAsync({ html });
}