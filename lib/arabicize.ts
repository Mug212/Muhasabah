// Turns a zikr name typed in English letters (e.g. "SubhanAllah") into Arabic script.
// Known phrases give the correct, fully vowelled Arabic. Anything else is a best-effort
// letter-by-letter conversion, so it should be checked before saving.

const norm = (t: string) =>
  t.toLowerCase().replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1');

const P: [string[], string][] = [
  [['SubhanAllah', 'Subhan Allah'], 'سُبْحَانَ اللّٰهِ'],
  [['Alhamdulillah', 'Al hamdu lillah'], 'الْحَمْدُ لِلّٰهِ'],
  [['Allahu Akbar', 'Allah hu Akbar'], 'اللّٰهُ أَكْبَرُ'],
  [['La ilaha illallah', 'La ilaha illa Allah', 'Tahlil', 'Kalima'], 'لَا إِلٰهَ إِلَّا اللّٰهُ'],
  [['La ilaha illallah Muhammadur Rasulullah', 'Kalima Tayyiba'], 'لَا إِلٰهَ إِلَّا اللّٰهُ مُحَمَّدٌ رَسُولُ اللّٰهِ'],
  [['Astaghfirullah', 'Astaghfir Allah', 'Istighfar'], 'أَسْتَغْفِرُ اللّٰهَ'],
  [['Astaghfirullah wa atubu ilayh', 'Astaghfirullaha wa atubu ilaih'], 'أَسْتَغْفِرُ اللّٰهَ وَأَتُوبُ إِلَيْهِ'],
  [['Astaghfirullah al azim', 'Astaghfirullaha al azeem'], 'أَسْتَغْفِرُ اللّٰهَ الْعَظِيمَ'],
  [['SubhanAllahi wa bihamdihi', 'Subhan Allah wa bihamdihi'], 'سُبْحَانَ اللّٰهِ وَبِحَمْدِهِ'],
  [['SubhanAllahil Azim', 'SubhanAllah il azeem', 'Subhan Allah al azim'], 'سُبْحَانَ اللّٰهِ الْعَظِيمِ'],
  [['SubhanAllahi wa bihamdihi SubhanAllahil Azim'], 'سُبْحَانَ اللّٰهِ وَبِحَمْدِهِ سُبْحَانَ اللّٰهِ الْعَظِيمِ'],
  [['La hawla wa la quwwata illa billah', 'La hawla wala quwwata illa billah', 'Hawqala'], 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللّٰهِ'],
  [['Hasbunallahu wa nimal wakil', 'Hasbunallah', 'Hasbunallahu wa niamal wakeel'], 'حَسْبُنَا اللّٰهُ وَنِعْمَ الْوَكِيلُ'],
  [['Durood', 'Darood', 'Durood Sharif', 'Salawat', 'Salat alan Nabi', 'Allahumma salli ala Muhammad'], 'اللّٰهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ'],
  [['Allahumma salli ala Muhammad wa ala ali Muhammad'], 'اللّٰهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ وَعَلَىٰ آلِ مُحَمَّدٍ'],
  [['Salallahu alaihi wasallam', 'Sallallahu alayhi wa sallam', 'SAW', 'PBUH'], 'صَلَّى اللّٰهُ عَلَيْهِ وَسَلَّمَ'],
  [['Bismillah'], 'بِسْمِ اللّٰهِ'],
  [['Bismillahir Rahmanir Rahim', 'Bismillah ir rahman ir rahim'], 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيمِ'],
  [['Masha Allah', 'MashaAllah'], 'مَا شَاءَ اللّٰهُ'],
  [['Insha Allah', 'InshaAllah'], 'إِنْ شَاءَ اللّٰهُ'],
  [['Jazak Allahu khairan', 'Jazakallah khair'], 'جَزَاكَ اللّٰهُ خَيْرًا'],
  [['Ya Allah'], 'يَا اللّٰهُ'],
  [['Ya Rahman'], 'يَا رَحْمٰنُ'],
  [['Ya Hayyu ya Qayyum'], 'يَا حَيُّ يَا قَيُّومُ'],
  [['Rabbana atina fid dunya hasanah', 'Rabbana atina'], 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ'],
  [['Rabbi zidni ilma'], 'رَبِّ زِدْنِي عِلْمًا'],
  [['Ayatul Kursi', 'Ayat al Kursi'], 'اللّٰهُ لَا إِلٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ'],
  [['Surah Ikhlas', 'Ikhlas', 'Qul huwa Allahu ahad'], 'قُلْ هُوَ اللّٰهُ أَحَدٌ'],
  [['Surah Fatiha', 'Fatiha', 'Al Fatiha'], 'الْحَمْدُ لِلّٰهِ رَبِّ الْعَالَمِينَ'],
  [['Tasbih Fatima', 'Tasbeeh e Fatima'], 'سُبْحَانَ اللّٰهِ، الْحَمْدُ لِلّٰهِ، اللّٰهُ أَكْبَرُ'],
];
const PHRASES = new Map<string, string>();
for (const [keys, ar] of P) for (const k of keys) PHRASES.set(norm(k), ar);

// word-level pieces, used for phrases we don't know as a whole
const W: Record<string, string> = {
  allah: 'اللّٰه', allahu: 'اللّٰهُ', allahumma: 'اللّٰهُمَّ', ya: 'يَا', la: 'لَا', wa: 'وَ', illa: 'إِلَّا', ilaha: 'إِلٰهَ',
  subhan: 'سُبْحَانَ', subhanallah: 'سُبْحَانَ اللّٰهِ', alhamdu: 'الْحَمْدُ', lillah: 'لِلّٰهِ', akbar: 'أَكْبَرُ', azim: 'الْعَظِيمِ', azeem: 'الْعَظِيمِ',
  rabb: 'رَبّ', rabbi: 'رَبِّ', rabbana: 'رَبَّنَا', rahman: 'رَحْمٰنُ', rahim: 'رَحِيمُ', ghafur: 'غَفُورٌ', ghafoor: 'غَفُورٌ',
  muhammad: 'مُحَمَّدٍ', rasul: 'رَسُولُ', rasulullah: 'رَسُولُ اللّٰهِ', nabi: 'النَّبِيِّ', salli: 'صَلِّ', ala: 'عَلَىٰ', ali: 'آلِ',
  bismillah: 'بِسْمِ اللّٰهِ', bihamdihi: 'بِحَمْدِهِ', billah: 'بِاللّٰهِ', astaghfir: 'أَسْتَغْفِرُ', atubu: 'أَتُوبُ', ilayh: 'إِلَيْهِ', ilaih: 'إِلَيْهِ',
  hasbi: 'حَسْبِيَ', hasbuna: 'حَسْبُنَا', tawakkal: 'تَوَكَّلْتُ', alayhi: 'عَلَيْهِ', hawla: 'حَوْلَ', quwwata: 'قُوَّةَ', nimal: 'وَنِعْمَ', wakil: 'الْوَكِيلُ',
  salam: 'سَلَامٌ', salamu: 'السَّلَامُ', alaykum: 'عَلَيْكُمْ', khair: 'خَيْرًا', khairan: 'خَيْرًا', ameen: 'آمِين', amin: 'آمِين',
};

// letter by letter (no short vowels), for words not in the lists above
const DI: [string, string][] = [
  ['sh', 'ش'], ['kh', 'خ'], ['gh', 'غ'], ['th', 'ث'], ['dh', 'ذ'], ['ch', 'تش'], ['aa', 'ا'], ['ee', 'ي'], ['ii', 'ي'], ['oo', 'و'], ['uu', 'و'], ['ai', 'ي'], ['ay', 'ي'], ['au', 'و'], ['aw', 'و'],
];
const L: Record<string, string> = {
  b: 'ب', t: 'ت', j: 'ج', h: 'ه', d: 'د', r: 'ر', z: 'ز', s: 'س', f: 'ف', q: 'ق', k: 'ك', l: 'ل', m: 'م', n: 'ن', w: 'و', y: 'ي',
  g: 'غ', p: 'ب', v: 'ف', x: 'كس', c: 'ك',
};
function letters(word: string): string {
  let w = word.toLowerCase().replace(/[’`]/g, "'");
  let out = '';
  let i = 0;
  const first = (j: number) => j === 0;
  while (i < w.length) {
    const two = w.slice(i, i + 2);
    const hit = DI.find(([k]) => k === two);
    if (hit) { out += hit[1]; i += 2; continue; }
    const c = w[i];
    if (c === "'") { out += 'ع'; i++; continue; }
    if (L[c]) { out += L[c]; i++; continue; }
    if ('aeiou'.includes(c)) {
      // a vowel is written only at the start of a word, or as a long vowel (handled above)
      if (first(i)) out += c === 'a' ? 'أ' : c === 'i' || c === 'e' ? 'إ' : 'أ';
      i++; continue;
    }
    i++;
  }
  return out;
}

export function arabicize(input: string): string {
  const raw = input.trim();
  if (!raw) return '';
  if (/[\u0600-\u06FF]/.test(raw)) return raw;               // already Arabic
  const whole = PHRASES.get(norm(raw));
  if (whole) return whole;

  // try the longest known phrase at each position, then single known words, then letters
  const words = raw.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  for (let i = 0; i < words.length; ) {
    let done = false;
    for (let n = Math.min(6, words.length - i); n >= 1 && !done; n--) {
      const chunk = words.slice(i, i + n).join(' ');
      const hit = PHRASES.get(norm(chunk));
      if (hit) { out.push(hit); i += n; done = true; }
    }
    if (done) continue;
    const w = words[i];
    out.push(W[norm(w)] ?? W[w.toLowerCase().replace(/[^a-z]/g, '')] ?? letters(w.replace(/[^a-zA-Z'’`]/g, '')));
    i++;
  }
  return out.filter(Boolean).join(' ');
}
