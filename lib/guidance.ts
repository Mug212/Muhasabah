// Ayahs and hadith shown after logging a deed, a slip-up or a prayer.
// Translations are short paraphrases of the meaning, not word-for-word. Please have them checked
// against a trusted source (Qur'an.com, Sunnah.com) or a scholar before relying on them.

export type Guide = {
  tag: string;                       // short label shown on the popup
  ayah: { ar: string; en: string; ref: string };
  hadith: { en: string; src: string };
  reflect: string;                   // one calm line of explanation
};

const G: Record<string, Guide> = {
  charity: {
    tag: 'Charity',
    ayah: {
      ar: 'مَّثَلُ الَّذِينَ يُنفِقُونَ أَمْوَالَهُمْ فِي سَبِيلِ اللَّهِ كَمَثَلِ حَبَّةٍ أَنبَتَتْ سَبْعَ سَنَابِلَ فِي كُلِّ سُنبُلَةٍ مِّائَةُ حَبَّةٍ ۗ وَاللَّهُ يُضَاعِفُ لِمَن يَشَاءُ ۗ وَاللَّهُ وَاسِعٌ عَلِيمٌ',
      en: 'Those who spend their wealth in the way of Allah are like a grain that grows seven ears, each with a hundred grains. Allah multiplies for whom He wills, and He is Vast and All-Knowing.',
      ref: 'Al-Baqarah 2:261',
    },
    hadith: { en: 'Charity does not decrease wealth.', src: 'Sahih Muslim 2588' },
    reflect: 'Giving is never a loss. Even a small amount, given sincerely, is multiplied.',
  },
  quran: {
    tag: "Qur'an reading",
    ayah: { ar: 'وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا', en: 'And recite the Qur\'an in a slow, measured way.', ref: 'Al-Muzzammil 73:4' },
    hadith: {
      en: 'Whoever reads one letter of the Book of Allah earns a good deed, and each good deed is rewarded ten times over.',
      src: 'Jami at-Tirmidhi 2910',
    },
    reflect: 'A few verses with presence are better than many in a rush.',
  },
  helping: {
    tag: 'Helping others',
    ayah: {
      ar: 'وَتَعَاوَنُوا عَلَى الْبِرِّ وَالتَّقْوَىٰ ۖ وَلَا تَعَاوَنُوا عَلَى الْإِثْمِ وَالْعُدْوَانِ',
      en: 'Help one another in righteousness and piety, and do not help one another in sin and transgression.',
      ref: 'Al-Ma\'idah 5:2',
    },
    hadith: { en: 'Allah helps His servant as long as the servant is helping his brother.', src: 'Sahih Muslim 2699' },
    reflect: 'When you ease something for someone, Allah eases something for you.',
  },
  fasting: {
    tag: 'Fasting',
    ayah: {
      ar: 'يَا أَيُّهَا الَّذِينَ آمَنُوا كُتِبَ عَلَيْكُمُ الصِّيَامُ كَمَا كُتِبَ عَلَى الَّذِينَ مِن قَبْلِكُمْ لَعَلَّكُمْ تَتَّقُونَ',
      en: 'O you who believe, fasting is prescribed for you as it was prescribed for those before you, so that you may become mindful of Allah.',
      ref: 'Al-Baqarah 2:183',
    },
    hadith: {
      en: 'Whoever fasts a day for the sake of Allah, Allah will keep his face seventy years\' distance from the Fire.',
      src: 'Sahih al-Bukhari 2840, Sahih Muslim 1153',
    },
    reflect: 'The fast trains the heart as much as the body.',
  },
  family: {
    tag: 'Family kindness',
    ayah: {
      ar: 'وَقَضَىٰ رَبُّكَ أَلَّا تَعْبُدُوا إِلَّا إِيَّاهُ وَبِالْوَالِدَيْنِ إِحْسَانًا',
      en: 'Your Lord has decreed that you worship none but Him, and that you be good to your parents.',
      ref: 'Al-Isra 17:23',
    },
    hadith: { en: 'The best of you are those who are best to their families.', src: 'Jami at-Tirmidhi 3895' },
    reflect: 'Kindness at home is where character is truly shown.',
  },
  good: {
    tag: 'Good deed',
    ayah: { ar: 'فَمَن يَعْمَلْ مِثْقَالَ ذَرَّةٍ خَيْرًا يَرَهُ', en: 'Whoever does an atom\'s weight of good will see it.', ref: 'Az-Zalzalah 99:7' },
    hadith: {
      en: 'Do not belittle any good deed, even meeting your brother with a cheerful face.',
      src: 'Sahih Muslim 2626',
    },
    reflect: 'Nothing sincere is too small to count.',
  },

  backbiting: {
    tag: 'Backbiting',
    ayah: {
      ar: 'وَلَا يَغْتَب بَّعْضُكُم بَعْضًا ۚ أَيُحِبُّ أَحَدُكُمْ أَن يَأْكُلَ لَحْمَ أَخِيهِ مَيْتًا فَكَرِهْتُمُوهُ ۚ وَاتَّقُوا اللَّهَ ۚ إِنَّ اللَّهَ تَوَّابٌ رَّحِيمٌ',
      en: 'Do not backbite one another. Would any of you like to eat the flesh of his dead brother? You would hate it. Be mindful of Allah; Allah is the Accepter of repentance, Most Merciful.',
      ref: 'Al-Hujurat 49:12',
    },
    hadith: { en: 'Backbiting is mentioning your brother in a way he would dislike.', src: 'Sahih Muslim 2589' },
    reflect: 'If you can, make dua for the person and ask their forgiveness. The verse itself ends with mercy.',
  },
  anger: {
    tag: 'Anger',
    ayah: {
      ar: 'وَالْكَاظِمِينَ الْغَيْظَ وَالْعَافِينَ عَنِ النَّاسِ ۗ وَاللَّهُ يُحِبُّ الْمُحْسِنِينَ',
      en: 'Those who restrain their anger and pardon people. Allah loves the doers of good.',
      ref: 'Ali \'Imran 3:134',
    },
    hadith: {
      en: 'The strong person is not the one who wins at wrestling, but the one who controls himself when angry.',
      src: 'Sahih al-Bukhari 6114, Sahih Muslim 2609',
    },
    reflect: 'A pause, a glass of water, or a change of position all help. Tomorrow is a fresh start.',
  },
  gaze: {
    tag: 'Gaze and screen time',
    ayah: {
      ar: 'قُل لِّلْمُؤْمِنِينَ يَغُضُّوا مِنْ أَبْصَارِهِمْ وَيَحْفَظُوا فُرُوجَهُمْ ۚ ذَٰلِكَ أَزْكَىٰ لَهُمْ ۗ إِنَّ اللَّهَ خَبِيرٌ بِمَا يَصْنَعُونَ',
      en: 'Tell the believing men to lower their gaze and guard their private parts; that is purer for them. Allah is aware of what they do.',
      ref: 'An-Nur 24:30',
    },
    hadith: {
      en: 'There are two blessings many people lose out on: health and free time.',
      src: 'Sahih al-Bukhari 6412',
    },
    reflect: 'Small changes help: a screen limit, a different room, or putting the phone away at night.',
  },
  commitments: {
    tag: 'Keeping promises',
    ayah: { ar: 'يَا أَيُّهَا الَّذِينَ آمَنُوا أَوْفُوا بِالْعُقُودِ', en: 'O you who believe, fulfil your commitments.', ref: 'Al-Ma\'idah 5:1' },
    hadith: {
      en: 'Among the signs of a hypocrite: when he makes a promise, he breaks it.',
      src: 'Sahih al-Bukhari 33, Sahih Muslim 59',
    },
    reflect: 'Missing one is a reminder to plan better, not a verdict on you. Make it right where you can.',
  },
  sin: {
    tag: 'Tawbah',
    ayah: {
      ar: 'قُلْ يَا عِبَادِيَ الَّذِينَ أَسْرَفُوا عَلَىٰ أَنفُسِهِمْ لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ ۚ إِنَّ اللَّهَ يَغْفِرُ الذُّنُوبَ جَمِيعًا ۚ إِنَّهُ هُوَ الْغَفُورُ الرَّحِيمُ',
      en: 'Say: O My servants who have wronged themselves, do not despair of the mercy of Allah. Allah forgives all sins. He is the Forgiving, the Most Merciful.',
      ref: 'Az-Zumar 39:53',
    },
    hadith: {
      en: 'Every son of Adam makes mistakes, and the best of those who make mistakes are those who repent.',
      src: 'Jami at-Tirmidhi 2499, Sunan Ibn Majah 4251',
    },
    reflect: 'Noticing it and turning back is already the first step of tawbah.',
  },

  prayer_ok: {
    tag: 'Prayer on time',
    ayah: {
      ar: 'إِنَّ الصَّلَاةَ كَانَتْ عَلَى الْمُؤْمِنِينَ كِتَابًا مَّوْقُوتًا',
      en: 'Indeed, prayer has been prescribed for the believers at fixed times.',
      ref: 'An-Nisa 4:103',
    },
    hadith: {
      en: 'Asked which deed is most beloved to Allah, the Prophet ﷺ said: prayer at its proper time.',
      src: 'Sahih al-Bukhari 527',
    },
    reflect: 'Alhamdulillah. May it be accepted.',
  },
  prayer_jamaah: {
    tag: "Prayer in jama'ah",
    ayah: { ar: 'وَارْكَعُوا مَعَ الرَّاكِعِينَ', en: 'And bow down with those who bow down.', ref: 'Al-Baqarah 2:43' },
    hadith: {
      en: 'Prayer in congregation is twenty-seven times better than prayer alone.',
      src: 'Sahih al-Bukhari 645, Sahih Muslim 650',
    },
    reflect: 'Praying with others carries extra reward. Masha\'Allah.',
  },
  prayer_late: {
    tag: 'Late prayer',
    ayah: { ar: 'وَأَقِمِ الصَّلَاةَ لِذِكْرِي', en: 'And establish prayer for My remembrance.', ref: 'Ta-Ha 20:14' },
    hadith: {
      en: 'Whoever forgets a prayer or sleeps through it, let him pray it when he remembers it.',
      src: 'Sahih Muslim 684',
    },
    reflect: 'You prayed. Next time, try to catch it earlier in the window.',
  },
  prayer_missed: {
    tag: 'Missed prayer',
    ayah: { ar: 'وَأَقِمِ الصَّلَاةَ لِذِكْرِي', en: 'And establish prayer for My remembrance.', ref: 'Ta-Ha 20:14' },
    hadith: {
      en: 'Whoever forgets a prayer or sleeps through it, let him pray it when he remembers it.',
      src: 'Sahih Muslim 684',
    },
    reflect: 'It is saved in your Qada list. Pray it when you can, and ask Allah for ease.',
  },
};

const SAWAAB: [RegExp, string][] = [
  [/charit|sadaq|zakat|donat|give/i, 'charity'],
  [/quran|qur'an|recit/i, 'quran'],
  [/help|serv|volunteer/i, 'helping'],
  [/fast|roza|siyam/i, 'fasting'],
  [/family|parent|mother|father|kind|sibling|spouse/i, 'family'],
];
const GUNAH: [RegExp, string][] = [
  [/backbit|gossip|ghibah/i, 'backbiting'],
  [/anger|temper|shout/i, 'anger'],
  [/screen|gaze|phone|scroll|porn/i, 'gaze'],
  [/commit|promise|late|procrast/i, 'commitments'],
];

export function guideFor(type: 'sawaab' | 'gunah', name: string | null | undefined): Guide {
  const list = type === 'sawaab' ? SAWAAB : GUNAH;
  const hit = list.find(([re]) => re.test(name ?? ''));
  return G[hit ? hit[1] : type === 'sawaab' ? 'good' : 'sin'];
}

export function guideForPrayer(status: string): Guide | null {
  if (status === 'on_time') return G.prayer_ok;
  if (status === 'jamaah') return G.prayer_jamaah;
  if (status === 'late') return G.prayer_late;
  if (status === 'missed') return G.prayer_missed;
  return null;
}
