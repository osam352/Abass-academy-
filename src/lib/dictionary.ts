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
  source?: string;
  sourceUrl?: string;
  /** معنى معجمي إضافي بعد مراجعته في القاموس المحيط؛ لا يحل محل معنى المنهج. */
  lexicalMeaning?: string;
  lexicalRoot?: string;
  lexicalSource?: string;
  lexicalSourceUrl?: string;
};

export const classicalDictionaryReference = {
  title: 'القاموس المحيط',
  author: 'مجد الدين الفيروزآبادي',
  description: 'مرجع معجمي مساعد للتحقق من الدلالات والجذور، مع صياغة شرح مبسط للطلاب.',
  url: 'https://www.islamweb.net/ar/library/content/123/0/index.php',
} as const;

// الحقول غير الموثقة تظل فارغة حتى تُراجع من مصدر تعليمي معتمد.
export const dictionaryEntries: DictionaryEntry[] = [
{word:'كتاب',meaning:'الصُّحُفُ المجموعةُ، ويُطلق أيضًا على الرسالة.',plural:'كُتُب',kind:'اسم',root:'ك ت ب',example:'قرأتُ كتابًا مفيدًا.',source:'المعجم الوسيط – مجمع اللغة العربية بالقاهرة',sourceUrl:'https://www.arabicacademy.gov.eg/ar/%D9%85%D8%AD%D8%B1%D9%83-%D8%A7%D9%84%D8%A8%D8%AD%D8%AB/%D8%A7%D9%84%D9%83%D9%90%D8%AA%D8%A7%D8%A8%D9%8F?exact_search=true'},
{word:'الأمانة',meaning:'حفظ الحقوق وأداء ما اؤتمن الإنسان عليه.',kind:'اسم',root:'أ م ن',synonym:'الصدق',antonym:'الخيانة',example:'الأمانة خلق كريم.'},
{word:'الشجاعة',meaning:'قوة القلب والثبات عند مواجهة الصعوبات.',kind:'اسم',root:'ش ج ع',synonym:'الإقدام',antonym:'الجبن',example:'أظهر الجندي شجاعة.'},
{word:'التعاون',meaning:'عمل الأشخاص معًا لتحقيق هدف مشترك.',kind:'مصدر',root:'ع و ن',synonym:'التآزر',antonym:'التخاذل',example:'بالتعاون ننجح.'},
{word:'الفضيلة',meaning:'صفة حسنة تدل على حسن الخلق.',kind:'اسم',root:'ف ض ل',synonym:'المكرمة',antonym:'الرذيلة',example:'الصدق من الفضائل.',lexicalMeaning:'الفضيلة هي الدرجة الرفيعة في الفضل؛ والفضل ضد النقص.',lexicalRoot:'ف ض ل',lexicalSource:'القاموس المحيط، باب اللام، فصل الفاء، مادة فضل.',lexicalSourceUrl:'https://www.islamweb.net/ar/library/content/123/6406/%D9%81%D8%B5%D9%84-%D8%A7%D9%84%D9%81%D8%A7%D8%A1'},
{word:'الوفاء',meaning:'الالتزام بالعهد وعدم نقضه.',kind:'مصدر',root:'و ف ي',synonym:'الإخلاص',antonym:'الغدر',example:'الوفاء بالعهد من صفات النبلاء.',lexicalMeaning:'الوفاء بالعهد ضد الغدر؛ ويأتي الفعل وفى بمعنى أتمّ وأعطى الحق كاملًا.',lexicalRoot:'و ف ي',lexicalSource:'القاموس المحيط، باب الواو والياء، فصل الواو، مادة وفى.',lexicalSourceUrl:'https://www.islamweb.net/ar/library/content/123/8491/%D9%81%D8%B5%D9%84-%D8%A7%D9%84%D9%88%D8%A7%D9%88'},
{word:'الجهد',meaning:'ما يبذله الإنسان من طاقة وعمل.',kind:'اسم',root:'ج ه د',synonym:'المشقة',example:'بذل الطالب جهدًا كبيرًا.'},
{word:'النجاح',meaning:'تحقيق الهدف والوصول إلى نتيجة طيبة.',kind:'مصدر',root:'ن ج ح',synonym:'التوفيق',antonym:'الفشل',example:'الاجتهاد طريق النجاح.',lexicalMeaning:'الظفر بالشيء، ويقال نجح الأمر إذا تيسّر وسهل.',lexicalRoot:'ن ج ح',lexicalSource:'القاموس المحيط، باب الحاء، فصل النون، مادة نجح.',lexicalSourceUrl:'https://www.islamweb.net/ar/library/content/123/1610/%D9%81%D8%B5%D9%84-%D8%A7%D9%84%D9%86%D9%88%D9%86'},
{word:'الإيثار',meaning:'تقديم مصلحة الآخرين على المصلحة الشخصية.',kind:'مصدر',root:'أ ث ر',synonym:'التفضيل',antonym:'الأثرة',example:'الإيثار خلق نبيل.'},
{word:'الازدهار',meaning:'النمو والتقدم والانتعاش.',kind:'مصدر',root:'ز هـ ر',synonym:'الرقي',antonym:'التدهور',example:'بالعلم يتحقق ازدهار الوطن.'},
{word:'البيئة',meaning:'كل ما يحيط بالكائن الحي ويؤثر فيه.',kind:'اسم',example:'نحافظ على نظافة البيئة.'},
{word:'المثابرة',meaning:'الاستمرار في العمل بجد دون يأس.',kind:'اسم',root:'ث ب ر',synonym:'المواظبة',antonym:'الكسل',example:'المثابرة تقود إلى التفوق.'},
{word:'العزيمة',meaning:'قوة الإرادة والإصرار على تحقيق الهدف.',kind:'اسم',root:'ع ز م',synonym:'الإصرار',antonym:'التردد',example:'حقق هدفه بعزيمة قوية.'},
{word:'الكرم',meaning:'حب العطاء والسخاء.',kind:'اسم',root:'ك ر م',synonym:'الجود',antonym:'البخل',example:'الكرم من شيم العرب.',lexicalMeaning:'ضد اللؤم، ومن دلالاته صفة الكريم وسعة الخلق.',lexicalRoot:'ك ر م',lexicalSource:'القاموس المحيط، باب الميم، فصل الكاف، مادة الكرم.',lexicalSourceUrl:'https://www.islamweb.net/ar/library/content/123/7087/%D9%81%D8%B5%D9%84-%D8%A7%D9%84%D9%83%D8%A7%D9%81'},
{word:'التسامح',meaning:'العفو عن الآخرين واحترام اختلافهم.',kind:'مصدر',root:'س م ح',synonym:'العفو',antonym:'التعصب',example:'التسامح ينشر المحبة.'},
{word:'الوعي',meaning:'الفهم والإدراك لما يحدث حول الإنسان.',kind:'اسم',root:'و ع ي',synonym:'الإدراك',example:'الوعي أساس السلوك السليم.'},
{word:'الاستقامة',meaning:'الالتزام بالحق والسلوك الصحيح.',kind:'اسم',root:'ق و م',synonym:'الصلاح',antonym:'الانحراف',example:'الاستقامة طريق الخير.'},
{word:'الرفق',meaning:'اللين وحسن المعاملة.',kind:'اسم',root:'ر ف ق',synonym:'اللطف',antonym:'العنف',example:'الرفق بالحيوان واجب.'},
{word:'الطموح',meaning:'التطلع إلى تحقيق أهداف عالية.',kind:'اسم',root:'ط م ح',synonym:'التطلع',example:'الطموح يدفع إلى الاجتهاد.'},
{word:'المروءة',meaning:'كمال الخلق وحسن التصرف ومراعاة القيم.',kind:'اسم',example:'المروءة تظهر في المواقف.'},
{word:'الاعتزاز',meaning:'الشعور بالفخر والقيمة.',kind:'مصدر',root:'ع ز ز',synonym:'الفخر',antonym:'المهانة',example:'نعتز بلغتنا العربية.'},
{word:'ينبوع',meaning:'مصدر الماء الذي يخرج من الأرض، ويستعمل مجازًا لمصدر الخير.',kind:'اسم',root:'ن ب ع',synonym:'منبع',example:'العلم ينبوع المعرفة.'},
{word:'غزير',meaning:'كثير ووفير.',kind:'صفة',root:'غ ز ر',synonym:'وفير',antonym:'قليل',example:'هطلت أمطار غزيرة.'},
{word:'شاسع',meaning:'واسع ممتد.',kind:'صفة',root:'ش س ع',synonym:'فسيح',antonym:'ضيق',example:'هذا مكان شاسع.'},
{word:'يزدهر',meaning:'ينمو ويتقدم ويصبح في حال أفضل.',kind:'فعل مضارع',root:'ز هـ ر',synonym:'يتقدم',antonym:'يتدهور',example:'يزدهر المجتمع بالعلم.'},
{word:'يحث',meaning:'يدعو ويشجع على فعل شيء.',kind:'فعل مضارع',root:'ح ث ث',synonym:'يشجع',example:'يحث المعلم طلابه على القراءة.'},
{word:'يتحلى',meaning:'يتصف بصفة حسنة.',kind:'فعل مضارع',root:'ح ل ي',example:'يتحلى الطالب بالأدب.'},
{word:'نبيل',meaning:'شريف كريم الأخلاق.',kind:'صفة',root:'ن ب ل',synonym:'شريف',antonym:'وضيع',example:'هذا عمل نبيل.'},
{word:'راسخ',meaning:'ثابت ومتمكن.',kind:'صفة',root:'ر س خ',synonym:'ثابت',antonym:'متزعزع',example:'له علم راسخ.'},
{word:'يذود',meaning:'يدافع ويحمي.',kind:'فعل مضارع',root:'ذ و د',synonym:'يدافع',example:'يذود المواطن عن وطنه.'},
{word:'الضياء',meaning:'النور والإشراق.',kind:'اسم',root:'ض و ء',synonym:'النور',antonym:'الظلام',example:'الضياء يبدد الظلام.'}

  // مفردات من الجداول الأصلية «كلماتي الجديدة» في درسي أغلى من الذهب والصداقة.
  // نُقلت المعاني والجموع والمفردات والأضداد كما وردت في كتاب الطالب.
  {word:'السياج',meaning:'السور أو الحائط.',plural:'السُّوج، والأسوِجة',kind:'لفظ من النص',example:'وردت كلمة السياج في درس أغلى من الذهب.',grade:'الثالث الإعدادي',lesson:'أغلى من الذهب',source:'كتاب الطالب – جدول كلماتي الجديدة، ص ٢٢'},
  {word:'تتجلى',meaning:'تظهر وتتضح.',kind:'فعل مضارع',antonym:'تختفي، وتغمض',example:'تتجلى القيم في المواقف.',grade:'الثالث الإعدادي',lesson:'أغلى من الذهب',source:'كتاب الطالب – جدول كلماتي الجديدة، ص ٢٢'},
  {word:'كنف',meaning:'حفظ ورعاية.',plural:'أكناف',kind:'اسم',example:'يعيش الطفل في كنف أسرته.',grade:'الثالث الإعدادي',lesson:'أغلى من الذهب',source:'كتاب الطالب – جدول كلماتي الجديدة، ص ٢٢'},
  {word:'المغريات',meaning:'الأشياء الجاذبة أو الخادعة التي تثير الطمع.',singular:'المُغرية',kind:'اسم',example:'يتجنب الإنسان المغريات الضارة.',grade:'الثالث الإعدادي',lesson:'أغلى من الذهب',source:'كتاب الطالب – جدول كلماتي الجديدة، ص ٢٢'},
  {word:'ساحقة',meaning:'حاسمة.',kind:'صفة',example:'وردت في سياق وصف الأفضلية الساحقة.',grade:'الثالث الإعدادي',lesson:'أغلى من الذهب',source:'كتاب الطالب – جدول كلماتي الجديدة، ص ٢٢'},
  {word:'النزال',meaning:'المواجهة.',kind:'اسم',example:'استعد اللاعب للنزال.',grade:'الثالث الإعدادي',lesson:'أغلى من الذهب',source:'كتاب الطالب – جدول كلماتي الجديدة، ص ٢٢'},
  {word:'كفيلة',meaning:'ضامنة.',kind:'صفة',example:'كانت الإصابة كفيلة بمنح المنافس أفضلية.',grade:'الثالث الإعدادي',lesson:'أغلى من الذهب',source:'كتاب الطالب – جدول كلماتي الجديدة، ص ٢٢'},
  {word:'التتويج',meaning:'التكريم.',kind:'مصدر',example:'فرح اللاعب بالتتويج.',grade:'الثالث الإعدادي',lesson:'أغلى من الذهب',source:'كتاب الطالب – جدول كلماتي الجديدة، ص ٢٢'},
  {word:'الدنايا',meaning:'النقائص والمعايب.',singular:'الدنيئة',kind:'اسم',antonym:'الفضائل والمكارم',example:'يترفع الإنسان عن الدنايا.',grade:'الثالث الإعدادي',lesson:'أغلى من الذهب',source:'كتاب الطالب – جدول كلماتي الجديدة، ص ٢٢'},
  {word:'التعصب',meaning:'التشدد.',kind:'مصدر',antonym:'التسامح',example:'التعصب الأعمى ضد التسامح.',grade:'الثالث الإعدادي',lesson:'أغلى من الذهب',source:'كتاب الطالب – جدول كلماتي الجديدة، ص ٢٢'},
  {word:'أحلك',meaning:'أشد وأصعب.',kind:'صفة',example:'تظهر القيم في أحلك الظروف.',grade:'الثالث الإعدادي',lesson:'أغلى من الذهب',source:'كتاب الطالب – جدول كلماتي الجديدة، ص ٢٢'},
  {word:'أسدوها',meaning:'قدموها وأعطوها وبذلوا لها.',kind:'فعل ماض',antonym:'منعوها، وبخلوا بها',example:'أسدى الأصدقاء النصيحة لصديقهم.',grade:'الثالث الإعدادي',lesson:'الصداقة',source:'كتاب الطالب – جدول كلماتي الجديدة، ص ٣٨'},
  {word:'حصيفًا',meaning:'متعقلًا وحكيمًا.',kind:'صفة',antonym:'طائشًا، وأحمق',example:'كان حصيفًا في اختيار أصدقائه.',grade:'الثالث الإعدادي',lesson:'الصداقة',source:'كتاب الطالب – جدول كلماتي الجديدة، ص ٣٨'},
  {word:'الخلصاء',meaning:'الأصدقاء المخلصون المقربون.',singular:'الخليص',kind:'اسم',example:'يستعين الإنسان بأصدقائه الخلصاء.',grade:'الثالث الإعدادي',lesson:'الصداقة',source:'كتاب الطالب – جدول كلماتي الجديدة، ص ٣٨'},
  {word:'حري',meaning:'جدير.',kind:'صفة',example:'هو حري بالتقدير.',grade:'الثالث الإعدادي',lesson:'الصداقة',source:'كتاب الطالب – جدول كلماتي الجديدة، ص ٣٨'},
  {word:'يسعفك',meaning:'يغيثك وينجدك ويساعدك.',kind:'فعل مضارع',antonym:'يخذلك، ويتخلى عنك',example:'الصديق الوفي يسعفك في الشدة.',grade:'الثالث الإعدادي',lesson:'الصداقة',source:'كتاب الطالب – جدول كلماتي الجديدة، ص ٣٨'},
  {word:'العسرة',meaning:'الشدة والضيق.',kind:'اسم',antonym:'اليسر والرخاء',example:'يقف الصديق معك في العسرة.',grade:'الثالث الإعدادي',lesson:'الصداقة',source:'كتاب الطالب – جدول كلماتي الجديدة، ص ٣٨',lexicalMeaning:'العُسرة خلاف الميسرة، والعُسر ضد اليُسر.',lexicalRoot:'ع س ر',lexicalSource:'القاموس المحيط، باب الراء، فصل العين، مادة عسر.',lexicalSourceUrl:'https://www.islamweb.net/ar/library/content/123/2643/%D9%81%D8%B5%D9%84-%D8%A7%D9%84%D8%B9%D9%8A%D9%86'},
  {word:'باشًّا',meaning:'متهلل الوجه ومسرورًا ومبتسمًا.',kind:'صفة',antonym:'عابسًا، ومتجهمًا',example:'يلقى الصديق صديقه باشًّا.',grade:'الثالث الإعدادي',lesson:'الصداقة',source:'كتاب الطالب – جدول كلماتي الجديدة، ص ٣٨'},
  {word:'مراء',meaning:'جدال أو خلاف.',kind:'اسم',antonym:'وفاق',example:'لا يدخل الصديقان في مراء.',grade:'الثالث الإعدادي',lesson:'الصداقة',source:'كتاب الطالب – جدول كلماتي الجديدة، ص ٣٨'},
  {word:'التروي',meaning:'التأني والتمهل.',kind:'مصدر',antonym:'التسرع، والتعجل',example:'التروي يعين على حسن الاختيار.',grade:'الثالث الإعدادي',lesson:'الصداقة',source:'كتاب الطالب – جدول كلماتي الجديدة، ص ٣٨'},
  {word:'موجدة',meaning:'حقد وكراهية وعداوة.',kind:'اسم',example:'لا تجعل الخلاف سببًا للموجدة.',grade:'الثالث الإعدادي',lesson:'الصداقة',source:'كتاب الطالب – جدول كلماتي الجديدة، ص ٣٨'},
  {word:'الزلل',meaning:'الخطأ.',kind:'اسم',example:'التروي يحمي من الزلل.',grade:'الثالث الإعدادي',lesson:'الصداقة',source:'كتاب الطالب – جدول كلماتي الجديدة، ص ٣٨'},
  {word:'عابر',meaning:'زائل غير دائم.',kind:'صفة',example:'الصديق الحقيقي ليس رفيقًا عابرًا.',grade:'الثالث الإعدادي',lesson:'الصداقة',source:'كتاب الطالب – جدول كلماتي الجديدة، ص ٣٨'},
];

export function searchDictionary(query: string): DictionaryEntry[] {
  const normalized = normAr(query);
  if (!normalized) return [];

  const terms = new Set([normalized]);
  // السماح بالبحث عن "الكتاب" والوصول إلى المدخل "كتاب".
  if (normalized.startsWith('ال') && normalized.length > 2) {
    terms.add(normalized.slice(2));
  }

  return dictionaryEntries.filter((entry) => {
    const searchable = [
      entry.word, entry.meaning, entry.singular, entry.plural,
      entry.kind, entry.root, entry.synonym, entry.antonym,
      entry.example, entry.grade, entry.lesson, entry.source,
      entry.lexicalMeaning, entry.lexicalRoot, entry.lexicalSource,
    ].filter(Boolean).map((value) => normAr(value)).join(' ');
    return [...terms].some((term) => searchable.includes(term));
  });
}
