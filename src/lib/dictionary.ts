import { normAr } from '@/lib/ar';

export type DictionaryEntry = {
  word: string;
  meaning: string;
  singular?: string;
  plural?: string;
  kind: string;
  root?: string;
  synonym?: string;
  antonym?: string;
  example: string;
  grade?: string;
  lesson?: string;
  source: string;
  sourceUrl?: string;
  lexicalMeaning?: string;
  lexicalRoot?: string;
  lexicalSource?: string;
  lexicalSourceUrl?: string;
};

export const classicalDictionaryReference = {
  title: 'القاموس المحيط',
  author: 'مجد الدين الفيروزآبادي',
  description: 'مرجع معجمي مساعد للتحقق من الدلالات والجذور، ولا يحل محل معنى كتاب المنهج.',
  url: 'https://www.islamweb.net/ar/library/content/123/0/index.php',
  searchUrl: 'https://www.islamweb.net/ar/library/content/123/1/القاموس-المحيط?idfrom=1&idto=8553',
} as const;

// مصدر واحد للقاموس. مفردات الدروس من جداول «كلماتي الجديدة» المنشورة.
// لم تُضف مفردة تعليمية بلا مصدر يمكن الرجوع إليه.
export const dictionaryEntries: DictionaryEntry[] = [
  {
    word: 'كتاب', meaning: 'الصُّحُفُ المجموعةُ، ويُطلق أيضًا على الرسالة.',
    plural: 'كُتُب', kind: 'اسم', root: 'ك ت ب',
    example: 'قرأتُ كتابًا مفيدًا.',
    source: 'المعجم الوسيط – مجمع اللغة العربية بالقاهرة',
    sourceUrl: 'https://www.arabicacademy.gov.eg/ar/محرك-البحث/الكِتابُ?exact_search=true',
  },
  {
    word: 'الأمانة', meaning: 'الوفاء؛ والوديعة.',
    kind: 'اسم', root: 'أ م ن', synonym: 'الوفاء', antonym: 'الخيانة',
    example: 'حافظ الطالب على الأمانة.',
    source: 'المعجم الوسيط – مجمع اللغة العربية بالقاهرة',
    sourceUrl: 'https://www.arabicacademy.gov.eg/ar/محرك-البحث/الأمانة?exact_search=true',
  },
  {
    word: 'الفاعل', meaning: 'في اصطلاح النحاة: اسم أُسنِد إليه فعل أصلي الصيغة أو شبه فعل متقدم عليه.',
    kind: 'اسم ومصطلح نحوي', root: 'ف ع ل',
    example: 'في جملة «كتب الطالبُ» كلمة الطالب فاعل.',
    source: 'المعجم الوسيط – مجمع اللغة العربية بالقاهرة',
    sourceUrl: 'https://www.arabicacademy.gov.eg/ar/محرك-البحث/الفاعِلُ?exact_search=true',
  },
  {
    word: 'الصبر', meaning: 'التجلُّد وحُسن الاحتمال، واحتمال المكروه دون جزع.',
    kind: 'مصدر', root: 'ص ب ر', antonym: 'الجزع',
    example: 'يحتاج النجاح إلى الصبر.',
    source: 'المعجم الوسيط – مجمع اللغة العربية بالقاهرة',
    sourceUrl: 'https://www.arabicacademy.gov.eg/ar/محرك-البحث/الصَّبْرُ?exact_search=true',
  },
  {
    word: 'السياج', meaning: 'السور أو الحائط.',
    plural: 'السُّوج، والأسوِجة', kind: 'اسم',
    example: 'الأخلاق سياج يحمي الإنسان.',
    grade: 'الثالث الإعدادي', lesson: 'أغلى من الذهب',
    source: 'كتاب الطالب – جدول كلماتي الجديدة، ص ٢٢',
  },
  {
    word: 'تتجلى', meaning: 'تظهر وتتضح.',
    kind: 'فعل مضارع', antonym: 'تختفي، وتغمض',
    example: 'تتجلى الأخلاق في المواقف.',
    grade: 'الثالث الإعدادي', lesson: 'أغلى من الذهب',
    source: 'كتاب الطالب – جدول كلماتي الجديدة، ص ٢٢',
  },
  {
    word: 'كنف', meaning: 'حفظ ورعاية.',
    plural: 'أكناف', kind: 'اسم',
    example: 'نشأ الطفل في كنف أسرته.',
    grade: 'الثالث الإعدادي', lesson: 'أغلى من الذهب',
    source: 'كتاب الطالب – جدول كلماتي الجديدة، ص ٢٢',
  },
  {
    word: 'المغريات', meaning: 'الأشياء الجاذبة أو الخادعة التي تثير الطمع.',
    singular: 'المغرية', kind: 'اسم',
    example: 'يتجنب الإنسان المغريات الضارة.',
    grade: 'الثالث الإعدادي', lesson: 'أغلى من الذهب',
    source: 'كتاب الطالب – جدول كلماتي الجديدة، ص ٢٢',
  },
  {
    word: 'ساحقة', meaning: 'حاسمة.',
    kind: 'صفة',
    example: 'حقق الفريق انتصارات ساحقة.',
    grade: 'الثالث الإعدادي', lesson: 'أغلى من الذهب',
    source: 'كتاب الطالب – جدول كلماتي الجديدة، ص ٢٢',
  },
  {
    word: 'النزال', meaning: 'المواجهة.',
    kind: 'اسم',
    example: 'بدأ النزال بين المتنافسين.',
    grade: 'الثالث الإعدادي', lesson: 'أغلى من الذهب',
    source: 'كتاب الطالب – جدول كلماتي الجديدة، ص ٢٢',
  },
  {
    word: 'كفيلة', meaning: 'ضامنة.',
    kind: 'صفة',
    example: 'كانت النصيحة كفيلة بحل المشكلة.',
    grade: 'الثالث الإعدادي', lesson: 'أغلى من الذهب',
    source: 'كتاب الطالب – جدول كلماتي الجديدة، ص ٢٢',
  },
  {
    word: 'التتويج', meaning: 'التكريم.',
    kind: 'مصدر',
    example: 'فرح اللاعب بالتتويج.',
    grade: 'الثالث الإعدادي', lesson: 'أغلى من الذهب',
    source: 'كتاب الطالب – جدول كلماتي الجديدة، ص ٢٢',
  },
  {
    word: 'الدنايا', meaning: 'النقائص والمعايب.',
    singular: 'الدنيئة', kind: 'اسم', antonym: 'الفضائل والمكارم',
    example: 'يترفع الإنسان عن الدنايا.',
    grade: 'الثالث الإعدادي', lesson: 'أغلى من الذهب',
    source: 'كتاب الطالب – جدول كلماتي الجديدة، ص ٢٢',
  },
  {
    word: 'التعصب', meaning: 'التشدد.',
    kind: 'مصدر', antonym: 'التسامح',
    example: 'التعصب الأعمى يضر المجتمع.',
    grade: 'الثالث الإعدادي', lesson: 'أغلى من الذهب',
    source: 'كتاب الطالب – جدول كلماتي الجديدة، ص ٢٢',
  },
  {
    word: 'أحلك', meaning: 'أشد وأصعب.',
    kind: 'صفة',
    example: 'تظهر القيم في أحلك الظروف.',
    grade: 'الثالث الإعدادي', lesson: 'أغلى من الذهب',
    source: 'كتاب الطالب – جدول كلماتي الجديدة، ص ٢٢',
  },
  {
    word: 'أسدوها', meaning: 'قدموها وأعطوها وبذلوا لها.',
    kind: 'فعل ماض', antonym: 'منعوها، وبخلوا بها',
    example: 'أسدى الصديق النصيحة لصديقه.',
    grade: 'الثالث الإعدادي', lesson: 'الصداقة',
    source: 'كتاب الطالب – جدول كلماتي الجديدة، ص ٣٨',
  },
  {
    word: 'حصيفًا', meaning: 'متعقلًا وحكيمًا.',
    kind: 'صفة', antonym: 'طائشًا، وأحمق',
    example: 'كان حصيفًا في اختياراته.',
    grade: 'الثالث الإعدادي', lesson: 'الصداقة',
    source: 'كتاب الطالب – جدول كلماتي الجديدة، ص ٣٨',
    lexicalMeaning: 'يذكر القاموس «البهزر» بمعنى الحصيف العاقل؛ وهو شاهد معجمي على معنى الحصيف.',
    lexicalRoot: 'ب هـ ز ر (لفظ شاهد في القاموس، وليس جذر كلمة حصيف)',
    lexicalSource: 'القاموس المحيط، باب الراء، فصل الباء، مادة بهزر.',
    lexicalSourceUrl: 'https://www.islamweb.net/ar/library/content/123/2343/فصل-الباء',
  },
  {
    word: 'الخلصاء', meaning: 'الأصدقاء المخلصون المقربون.',
    singular: 'الخليص', kind: 'اسم',
    example: 'يعتز المرء بأصدقائه الخلصاء.',
    grade: 'الثالث الإعدادي', lesson: 'الصداقة',
    source: 'كتاب الطالب – جدول كلماتي الجديدة، ص ٣٨',
  },
  {
    word: 'حري', meaning: 'جدير.',
    kind: 'صفة',
    example: 'هو حري بالتقدير.',
    grade: 'الثالث الإعدادي', lesson: 'الصداقة',
    source: 'كتاب الطالب – جدول كلماتي الجديدة، ص ٣٨',
  },
  {
    word: 'يسعفك', meaning: 'يغيثك وينجدك ويساعدك.',
    kind: 'فعل مضارع', antonym: 'يخذلك، ويتخلى عنك',
    example: 'الصديق الوفي يسعفك في الشدة.',
    grade: 'الثالث الإعدادي', lesson: 'الصداقة',
    source: 'كتاب الطالب – جدول كلماتي الجديدة، ص ٣٨',
  },
  {
    word: 'العسرة', meaning: 'الشدة والضيق.',
    kind: 'اسم', antonym: 'اليسر والرخاء',
    example: 'يقف الصديق معك في العسرة.',
    grade: 'الثالث الإعدادي', lesson: 'الصداقة',
    source: 'كتاب الطالب – جدول كلماتي الجديدة، ص ٣٨',
    lexicalMeaning: 'العُسرة خلاف الميسرة، والعُسر ضد اليُسر.',
    lexicalRoot: 'ع س ر',
    lexicalSource: 'القاموس المحيط، باب الراء، فصل العين، مادة عسر.',
    lexicalSourceUrl: 'https://www.islamweb.net/ar/library/content/123/2643/فصل-العين',
  },
  {
    word: 'باشًّا', meaning: 'متهلل الوجه ومسرورًا ومبتسمًا.',
    kind: 'صفة', antonym: 'عابسًا، ومتجهمًا',
    example: 'استقبل صديقه باشًّا.',
    grade: 'الثالث الإعدادي', lesson: 'الصداقة',
    source: 'كتاب الطالب – جدول كلماتي الجديدة، ص ٣٨',
  },
  {
    word: 'مراء', meaning: 'جدال أو خلاف.',
    kind: 'اسم', antonym: 'وفاق',
    example: 'ابتعد الصديقان عن المراء.',
    grade: 'الثالث الإعدادي', lesson: 'الصداقة',
    source: 'كتاب الطالب – جدول كلماتي الجديدة، ص ٣٨',
  },
  {
    word: 'الإيثار', meaning: 'تفضيل الآخرين على النفس.',
    kind: 'مصدر', root: 'أ ث ر', antonym: 'الأثرة والأنانية',
    example: 'الإيثار خلق كريم.',
    grade: 'الثالث الإعدادي', lesson: 'الصداقة',
    source: 'كتاب الطالب – جدول كلماتي الجديدة، ص ٣٨',
  },
  {
    word: 'التروي', meaning: 'التأني والتمهل.',
    kind: 'مصدر', antonym: 'التسرع والتعجل',
    example: 'التروي يعين على حسن الاختيار.',
    grade: 'الثالث الإعدادي', lesson: 'الصداقة',
    source: 'كتاب الطالب – جدول كلماتي الجديدة، ص ٣٨',
  },
  {
    word: 'موجدة', meaning: 'حقد وكراهية وعداوة.',
    kind: 'اسم',
    example: 'لا تجعل الخلاف سببًا للموجدة.',
    grade: 'الثالث الإعدادي', lesson: 'الصداقة',
    source: 'كتاب الطالب – جدول كلماتي الجديدة، ص ٣٨',
  },
  {
    word: 'الزلل', meaning: 'الخطأ.',
    kind: 'اسم',
    example: 'التروي يحمي من الزلل.',
    grade: 'الثالث الإعدادي', lesson: 'الصداقة',
    source: 'كتاب الطالب – جدول كلماتي الجديدة، ص ٣٨',
  },
  {
    word: 'عابر', meaning: 'زائل غير دائم.',
    kind: 'صفة',
    example: 'لا تكن صداقة المرء أمرًا عابرًا.',
    grade: 'الثالث الإعدادي', lesson: 'الصداقة',
    source: 'كتاب الطالب – جدول كلماتي الجديدة، ص ٣٨',
  },
  {
    word: 'الكرم', meaning: 'حب العطاء والسخاء.',
    kind: 'اسم', root: 'ك ر م', synonym: 'الجود', antonym: 'البخل',
    example: 'الكرم من شيم العرب.',
    source: 'القاموس المحيط، مادة كرم.',
    lexicalMeaning: 'ضد اللؤم، ومن دلالاته صفة الكريم وسعة الخلق.',
    lexicalRoot: 'ك ر م',
    lexicalSource: 'القاموس المحيط، باب الميم، فصل الكاف، مادة الكرم.',
    lexicalSourceUrl: 'https://www.islamweb.net/ar/library/content/123/7087/فصل-الكاف',
  },
  {
    word: 'الوفاء', meaning: 'إتمام العهد وأداء الحق كاملًا.',
    kind: 'مصدر', root: 'و ف ي', synonym: 'الإخلاص', antonym: 'الغدر',
    example: 'الوفاء بالعهد من صفات النبلاء.',
    source: 'القاموس المحيط، مادة وفى.',
    lexicalMeaning: 'الوفاء بالعهد ضد الغدر؛ ويأتي الفعل وفى بمعنى أتمّ وأعطى الحق كاملًا.',
    lexicalRoot: 'و ف ي',
    lexicalSource: 'القاموس المحيط، باب الواو والياء، فصل الواو، مادة وفى.',
    lexicalSourceUrl: 'https://www.islamweb.net/ar/library/content/123/8491/فصل-الواو',
  },
  {
    word: 'الفضيلة', meaning: 'الدرجة الرفيعة في الفضل.',
    kind: 'اسم', root: 'ف ض ل', antonym: 'الرذيلة',
    example: 'الصدق من الفضائل.',
    source: 'القاموس المحيط، مادة فضل.',
    lexicalMeaning: 'الفضيلة هي الدرجة الرفيعة في الفضل؛ والفضل ضد النقص.',
    lexicalRoot: 'ف ض ل',
    lexicalSource: 'القاموس المحيط، باب اللام، فصل الفاء، مادة فضل.',
    lexicalSourceUrl: 'https://www.islamweb.net/ar/library/content/123/6406/فصل-الفاء',
  },
  {
    word: 'النجاح', meaning: 'الظفر بالشيء.',
    kind: 'مصدر', root: 'ن ج ح', synonym: 'التوفيق', antonym: 'الفشل',
    example: 'الاجتهاد طريق النجاح.',
    source: 'القاموس المحيط، مادة نجح.',
    lexicalMeaning: 'الظفر بالشيء، ويقال نجح الأمر إذا تيسّر وسهل.',
    lexicalRoot: 'ن ج ح',
    lexicalSource: 'القاموس المحيط، باب الحاء، فصل النون، مادة نجح.',
    lexicalSourceUrl: 'https://www.islamweb.net/ar/library/content/123/1610/فصل-النون',
  },
];

export type DictionarySearchResult = {
  matches: DictionaryEntry[];
  related: Array<{ entry: DictionaryEntry; relation: 'مرادف' | 'مضاد' | 'مرادف ومضاد' }>;
};

function normalizedTerm(value: string): string {
  return normAr(value).replace(/^ال(?=.{2,}$)/, '');
}

/** مسافة تحريرية بسيطة لاقتراح الكلمة عند وجود خطأ كتابي واحد. */
function editDistanceAtMostOne(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else { i++; j++; }
  }
  if (i < a.length || j < b.length) edits++;
  return edits <= 1;
}

/** يبحث باللفظ والجذر أولًا، ثم بالمعنى والمرادفات، مع تسامح محدود مع الخطأ الكتابي. */
export function searchDictionary(query: string): DictionaryEntry[] {
  const normalized = normalizedTerm(query);
  if (!normalized) return [];
  const compactQuery = normalized.replace(/\\s+/g, '');
  const queryTokens = normalized.split(/\\s+/).filter(Boolean);

  return dictionaryEntries
    .map((entry) => {
      const word = normalizedTerm(entry.word);
      const root = normAr(entry.root ?? '').replace(/\\s+/g, '');
      const meaning = normalizedTerm(entry.meaning);
      const synonym = normalizedTerm(entry.synonym ?? '');
      const antonym = normalizedTerm(entry.antonym ?? '');
      const rank = word === normalized ? 0
        : word.startsWith(normalized) || normalized.startsWith(word) || word.includes(normalized) ? 1
        : root && (root.includes(compactQuery) || compactQuery.includes(root)) ? 2
        : meaning.includes(normalized) || queryTokens.some((token) => token.length > 2 && meaning.includes(token)) ? 3
        : synonym.includes(normalized) ? 4
        : antonym.includes(normalized) ? 5
        : normalized.length >= 4 && editDistanceAtMostOne(word, normalized) ? 6
        : 99;
      return { entry, rank };
    })
    .filter((item) => item.rank < 99)
    .sort((a, b) => a.rank - b.rank || a.entry.word.localeCompare(b.entry.word, 'ar'))
    .map((item) => item.entry);
}

/** المرادفات والأضداد تظهر في مساحة مستقلة بوصفها كلمات قريبة فقط. */
export function searchDictionaryWithRelated(query: string): DictionarySearchResult {
  const normalized = normAr(query);
  if (!normalized) return { matches: [], related: [] };

  const matches = searchDictionary(query);
  const matchedWords = new Set(matches.map((entry) => entry.word));
  const related = dictionaryEntries.flatMap((entry) => {
    if (matchedWords.has(entry.word)) return [];
    const synonymMatch = Boolean(entry.synonym && (
      normAr(entry.synonym).includes(normalized) || normalized.includes(normAr(entry.synonym))
    ));
    const antonymMatch = Boolean(entry.antonym && (
      normAr(entry.antonym).includes(normalized) || normalized.includes(normAr(entry.antonym))
    ));
    if (!synonymMatch && !antonymMatch) return [];
    const relation: DictionarySearchResult['related'][number]['relation'] = synonymMatch && antonymMatch ? 'مرادف ومضاد' : synonymMatch ? 'مرادف' : 'مضاد';
    return [{ entry, relation }];
  });

  return { matches, related };
}
