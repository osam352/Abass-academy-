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

  // مفردات إضافية مستخرجة من أقسام المفردات في الدروس المنشورة بالأكاديمية.
  // يوضح المصدر اسم الدرس، ولا تُنسب هذه الشروح إلى كتاب الوزارة إلا إذا نص الدرس على ذلك.
  {
    word: 'الآداب', meaning: 'السلوك الحسن وما ينبغي الالتزام به من قواعد التعامل.',
    kind: 'اسم جمع', singular: 'الأدب',
    example: 'من الآداب احترام المعلم والاستماع إليه.',
    grade: 'الصف الأول الابتدائي', lesson: 'آداب الفصل',
    source: 'قسم كلماتي الجديدة في درس آداب الفصل – ABASS ACADEMY',
  },
  {
    word: 'الفصل', meaning: 'المكان الذي يتعلم فيه التلاميذ.',
    kind: 'اسم',
    example: 'أحافظ على نظافة الفصل.',
    grade: 'الصف الأول الابتدائي', lesson: 'آداب الفصل',
    source: 'قسم كلماتي الجديدة في درس آداب الفصل – ABASS ACADEMY',
  },
  {
    word: 'أستمع', meaning: 'أُنصت باهتمام.',
    kind: 'فعل مضارع',
    example: 'أستمع إلى شرح المعلم.',
    grade: 'الصف الأول الابتدائي', lesson: 'آداب الفصل',
    source: 'قسم كلماتي الجديدة في درس آداب الفصل – ABASS ACADEMY',
  },
  {
    word: 'زملائي', meaning: 'أصحابي الذين يدرسون معي.',
    kind: 'اسم', singular: 'زميل',
    example: 'أتعاون مع زملائي في الفصل.',
    grade: 'الصف الأول الابتدائي', lesson: 'آداب الفصل',
    source: 'قسم كلماتي الجديدة في درس آداب الفصل – ABASS ACADEMY',
  },
  {
    word: 'المهملات', meaning: 'الأشياء التي لا نحتاج إليها أو نتركها بعد استعمالها.',
    kind: 'اسم جمع', singular: 'المُهْمَلة',
    example: 'أضع المهملات في السلة.',
    grade: 'الصف الأول الابتدائي', lesson: 'آداب الفصل',
    source: 'قسم كلماتي الجديدة في درس آداب الفصل – ABASS ACADEMY',
  },
  {
    word: 'سلة القمامة', meaning: 'الوعاء المخصص لإلقاء المخلفات.',
    kind: 'تركيب اسمي',
    example: 'ألقي الورقة في سلة القمامة.',
    grade: 'الصف الأول الابتدائي', lesson: 'آداب الفصل',
    source: 'قسم كلماتي الجديدة في درس آداب الفصل – ABASS ACADEMY',
  },
  {
    word: 'جَرَّت', meaning: 'سحبت الشيء وراءها على الأرض.',
    kind: 'فعل ماض',
    example: 'جرت النملة كيس القمح.',
    grade: 'الصف الأول الابتدائي', lesson: 'التعاون سر النجاح',
    source: 'قسم معاني الكلمات في درس التعاون سر النجاح – ABASS ACADEMY',
  },
  {
    word: 'كيس', meaning: 'وعاء نضع فيه الأشياء ونحملها.',
    kind: 'اسم', plural: 'أكياس',
    example: 'وضعت الحبوب في كيس.',
    grade: 'الصف الأول الابتدائي', lesson: 'التعاون سر النجاح',
    source: 'قسم معاني الكلمات في درس التعاون سر النجاح – ABASS ACADEMY',
  },
  {
    word: 'حبات القمح', meaning: 'حبوب صغيرة من نبات القمح الذي يُصنع منه الدقيق.',
    kind: 'تركيب اسمي', singular: 'حبة قمح',
    example: 'تجمعت حبات القمح في الكيس.',
    grade: 'الصف الأول الابتدائي', lesson: 'التعاون سر النجاح',
    source: 'قسم معاني الكلمات في درس التعاون سر النجاح – ABASS ACADEMY',
  },
  {
    word: 'ببطء', meaning: 'بتمهل، وعكسها بسرعة.',
    kind: 'ظرف',
    example: 'سار الطفل ببطء.',
    grade: 'الصف الأول الابتدائي', lesson: 'التعاون سر النجاح',
    source: 'قسم معاني الكلمات في درس التعاون سر النجاح – ABASS ACADEMY',
  },
  {
    word: 'متعبة', meaning: 'أصابها التعب وبذلت جهدًا كبيرًا.',
    kind: 'صفة',
    example: 'ساعدت الحمامة النملة المتعبة.',
    grade: 'الصف الأول الابتدائي', lesson: 'التعاون سر النجاح',
    source: 'قسم معاني الكلمات في درس التعاون سر النجاح – ABASS ACADEMY',
  },
  {
    word: 'قررت', meaning: 'عزمت واختارت أن تفعل شيئًا.',
    kind: 'فعل ماض',
    example: 'قررت التلميذة أن تساعد زميلتها.',
    grade: 'الصف الأول الابتدائي', lesson: 'التعاون سر النجاح',
    source: 'قسم معاني الكلمات في درس التعاون سر النجاح – ABASS ACADEMY',
  },
  {
    word: 'منقارها', meaning: 'فم الطائر الصلب المدبب.',
    kind: 'اسم', singular: 'منقار',
    example: 'التقط العصفور الحبة بمنقاره.',
    grade: 'الصف الأول الابتدائي', lesson: 'التعاون سر النجاح',
    source: 'قسم معاني الكلمات في درس التعاون سر النجاح – ABASS ACADEMY',
  },
  {
    word: 'أرسم', meaning: 'أخط بالقلم أو الألوان صورة أو شكلًا.',
    kind: 'فعل مضارع',
    example: 'أرسم منظرًا جميلًا.',
    grade: 'الصف الأول الابتدائي', lesson: 'لوحتي الجديدة',
    source: 'قسم معاني الكلمات في درس لوحتي الجديدة – ABASS ACADEMY',
  },
  {
    word: 'الأسود', meaning: 'جمع أَسَد، وهو حيوان مفترس.',
    kind: 'اسم جمع', singular: 'أَسَد',
    example: 'شاهدنا الأسود في حديقة الحيوان.',
    grade: 'الصف الأول الابتدائي', lesson: 'لوحتي الجديدة',
    source: 'قسم معاني الكلمات في درس لوحتي الجديدة – ABASS ACADEMY',
  },
  {
    word: 'القرود', meaning: 'جمع قِرْد.',
    kind: 'اسم جمع', singular: 'قِرْد',
    example: 'تتنقل القرود بين الأشجار.',
    grade: 'الصف الأول الابتدائي', lesson: 'لوحتي الجديدة',
    source: 'قسم معاني الكلمات في درس لوحتي الجديدة – ABASS ACADEMY',
  },
  {
    word: 'البلبل', meaning: 'طائر صغير عذب الصوت.',
    kind: 'اسم', plural: 'بلابل',
    example: 'غرد البلبل فوق الغصن.',
    grade: 'الصف الأول الابتدائي', lesson: 'لوحتي الجديدة',
    source: 'قسم معاني الكلمات في درس لوحتي الجديدة – ABASS ACADEMY',
  },
  {
    word: 'النسر', meaning: 'طائر جارح كبير الحجم.',
    kind: 'اسم', plural: 'نسور',
    example: 'يحلق النسر عاليًا.',
    grade: 'الصف الأول الابتدائي', lesson: 'لوحتي الجديدة',
    source: 'قسم معاني الكلمات في درس لوحتي الجديدة – ABASS ACADEMY',
  },
  {
    word: 'الصقر', meaning: 'طائر جارح يصيد فرائسه.',
    kind: 'اسم', plural: 'صقور',
    example: 'يتميز الصقر بقوة بصره.',
    grade: 'الصف الأول الابتدائي', lesson: 'لوحتي الجديدة',
    source: 'قسم معاني الكلمات في درس لوحتي الجديدة – ABASS ACADEMY',
  },
  {
    word: 'البومة', meaning: 'طائر معروف بنشاط كثير من أنواعه ليلًا.',
    kind: 'اسم', plural: 'بُوم',
    example: 'تعيش البومة في أماكن هادئة.',
    grade: 'الصف الأول الابتدائي', lesson: 'لوحتي الجديدة',
    source: 'قسم معاني الكلمات في درس لوحتي الجديدة – ABASS ACADEMY',
  },
  {
    word: 'لوحة', meaning: 'سطح أو ورقة يُرسم عليها.',
    kind: 'اسم', plural: 'لوحات',
    example: 'رسمت لوحة عن الطبيعة.',
    grade: 'الصف الأول الابتدائي', lesson: 'لوحتي الجديدة',
    source: 'قسم معاني الكلمات في درس لوحتي الجديدة – ABASS ACADEMY',
  },
  {
    word: 'انخرطت', meaning: 'شاركت واندَمَجت في العمل.',
    kind: 'فعل ماض',
    example: 'انخرطت الفتاة في العمل التطوعي.',
    grade: 'الصف الثاني الإعدادي', lesson: 'سيدة المقاومة المصرية – آمنة دهشان',
    source: 'قسم المفردات والتراكيب في درس الاستماع – ABASS ACADEMY',
  },
  {
    word: 'احتدم', meaning: 'اشتد وقوي.',
    kind: 'فعل ماض',
    example: 'احتدم النقاش بين المتحاورين.',
    grade: 'الصف الثاني الإعدادي', lesson: 'سيدة المقاومة المصرية – آمنة دهشان',
    source: 'قسم المفردات والتراكيب في درس الاستماع – ABASS ACADEMY',
  },
  {
    word: 'الصدارة', meaning: 'المقدمة أو المكانة المتقدمة.',
    kind: 'اسم', root: 'ص د ر',
    example: 'تقدمت المدرسة إلى الصدارة.',
    grade: 'الصف الثاني الإعدادي', lesson: 'سيدة المقاومة المصرية – آمنة دهشان',
    source: 'قسم المفردات والتراكيب في درس الاستماع – ABASS ACADEMY',
  },
  {
    word: 'الإغارة', meaning: 'الهجوم المباغت.',
    kind: 'مصدر', root: 'غ ي ر',
    example: 'وردت الإغارة في سياق الحديث عن الهجوم.',
    grade: 'الصف الثاني الإعدادي', lesson: 'سيدة المقاومة المصرية – آمنة دهشان',
    source: 'قسم المفردات والتراكيب في درس الاستماع – ABASS ACADEMY',
  },
  {
    word: 'الإسعافات الأولية', meaning: 'مساعدة عاجلة تُقدَّم للمصاب قبل الرعاية الطبية المتخصصة.',
    kind: 'تركيب اسمي',
    example: 'تعلمنا مبادئ الإسعافات الأولية.',
    grade: 'الصف الثاني الإعدادي', lesson: 'سيدة المقاومة المصرية – آمنة دهشان',
    source: 'قسم المفردات والتراكيب في درس الاستماع – ABASS ACADEMY',
  },
  {
    word: 'تسرّ', meaning: 'تُفرح.',
    kind: 'فعل مضارع',
    example: 'تسرّ الزهور الناظرين.',
    grade: 'الصف الرابع الابتدائي', lesson: 'في البستان',
    source: 'قسم معاني الكلمات في درس في البستان – ABASS ACADEMY',
  },
  {
    word: 'يشدو', meaning: 'يغرد أو ينشد بصوت جميل.',
    kind: 'فعل مضارع',
    example: 'يشدو البلبل فوق الشجرة.',
    grade: 'الصف الرابع الابتدائي', lesson: 'في البستان',
    source: 'قسم معاني الكلمات في درس في البستان – ABASS ACADEMY',
  },
  {
    word: 'يفتر', meaning: 'يضعف أو يتوقف عن النشاط.',
    kind: 'فعل مضارع',
    example: 'لا يفتر المجتهد عن طلب العلم.',
    grade: 'الصف الرابع الابتدائي', lesson: 'في البستان',
    source: 'قسم معاني الكلمات في درس في البستان – ABASS ACADEMY',
  },
  {
    word: 'شتيلًا', meaning: 'نباتًا صغيرًا يُغرس لينمو.',
    kind: 'اسم', singular: 'شتلة',
    example: 'زرع التلميذ شتيلًا في الحديقة.',
    grade: 'الصف الرابع الابتدائي', lesson: 'في البستان',
    source: 'قسم معاني الكلمات في درس في البستان – ABASS ACADEMY',
  },
  {
    word: 'ناشئ', meaning: 'فتى في بداية عمره.',
    kind: 'اسم', plural: 'ناشئون',
    example: 'يحتاج الناشئ إلى العلم والتوجيه.',
    grade: 'الصف السادس الابتدائي', lesson: 'إلى الشباب',
    source: 'قسم معاني المفردات في درس إلى الشباب – ABASS ACADEMY',
  },
  {
    word: 'العُلا', meaning: 'المراتب الرفيعة والمكانة العالية.',
    kind: 'اسم',
    example: 'يسعى المجتهد إلى العُلا.',
    grade: 'الصف السادس الابتدائي', lesson: 'إلى الشباب',
    source: 'قسم معاني المفردات في درس إلى الشباب – ABASS ACADEMY',
  },
  {
    word: 'امضِ', meaning: 'تابع السير وتقدم.',
    kind: 'فعل أمر',
    example: 'امضِ في طريق العلم.',
    grade: 'الصف السادس الابتدائي', lesson: 'إلى الشباب',
    source: 'قسم معاني المفردات في درس إلى الشباب – ABASS ACADEMY',
  },
  {
    word: 'طاب', meaning: 'حَسُن وجَمُل.',
    kind: 'فعل ماض',
    example: 'طاب العمل بحسن النية.',
    grade: 'الصف السادس الابتدائي', lesson: 'إلى الشباب',
    source: 'قسم معاني المفردات في درس إلى الشباب – ABASS ACADEMY',
  },
  {
    word: 'أضاء', meaning: 'أنار.',
    kind: 'فعل ماض',
    example: 'أضاء المصباح الغرفة.',
    grade: 'الصف السادس الابتدائي', lesson: 'سعادة الأوطان',
    source: 'قسم معاني المفردات في درس سعادة الأوطان – ABASS ACADEMY',
  },
  {
    word: 'التآخي', meaning: 'المحبة والتعاون بين الناس.',
    kind: 'مصدر', root: 'أ خ و',
    example: 'ينشر التآخي المحبة في المجتمع.',
    grade: 'الصف السادس الابتدائي', lesson: 'سعادة الأوطان',
    source: 'قسم معاني المفردات في درس سعادة الأوطان – ABASS ACADEMY',
  },
  {
    word: 'ربوع', meaning: 'نواحٍ وأماكن.',
    kind: 'اسم جمع', singular: 'رَبْع',
    example: 'انتشر الخير في ربوع الوطن.',
    grade: 'الصف السادس الابتدائي', lesson: 'سعادة الأوطان',
    source: 'قسم معاني المفردات في درس سعادة الأوطان – ABASS ACADEMY',
  },
  {
    word: 'يزهر', meaning: 'ينمو ويشرق، ويُستعمل أيضًا بمعنى يتفتح.',
    kind: 'فعل مضارع',
    example: 'يزهر الورد في الربيع.',
    grade: 'الصف السادس الابتدائي', lesson: 'سعادة الأوطان',
    source: 'قسم معاني المفردات في درس سعادة الأوطان – ABASS ACADEMY',
  },
  // كلمات إضافية وردت في نص نشيد «لوحتي الجديدة» المنشور بالأكاديمية.
  {
    word: 'الفيل', meaning: 'حيوان ثديي ضخم، له خرطوم طويل.', kind: 'اسم', plural: 'أفيال',
    example: 'شاهد الطفل الفيل في الحديقة.', grade: 'الصف الأول الابتدائي', lesson: 'لوحتي الجديدة',
    source: 'نص نشيد لوحتي الجديدة – ABASS ACADEMY؛ شرح المعنى من إعداد المعلم.',
  },
  {
    word: 'الأرنب', meaning: 'حيوان صغير من الثدييات، له أذنان طويلتان.', kind: 'اسم', plural: 'أرانب',
    example: 'يقفز الأرنب بين الأعشاب.', grade: 'الصف الأول الابتدائي', lesson: 'لوحتي الجديدة',
    source: 'نص نشيد لوحتي الجديدة – ABASS ACADEMY؛ شرح المعنى من إعداد المعلم.',
  },
  {
    word: 'القط', meaning: 'حيوان أليف من فصيلة السنوريات.', kind: 'اسم', plural: 'قطط',
    example: 'اعتنى الطفل بالقط الصغير.', grade: 'الصف الأول الابتدائي', lesson: 'لوحتي الجديدة',
    source: 'نص نشيد لوحتي الجديدة – ABASS ACADEMY؛ شرح المعنى من إعداد المعلم.',
  },
  {
    word: 'الثعلب', meaning: 'حيوان بري من فصيلة الكلبيات، معروف بذيله الكثيف.', kind: 'اسم', plural: 'ثعالب',
    example: 'رأى المسافر ثعلبًا في البرية.', grade: 'الصف الأول الابتدائي', lesson: 'لوحتي الجديدة',
    source: 'نص نشيد لوحتي الجديدة – ABASS ACADEMY؛ شرح المعنى من إعداد المعلم.',
  },
  {
    word: 'البطة', meaning: 'أنثى البط، وهي طائر مائي.', kind: 'اسم', plural: 'بطات',
    example: 'سبحت البطة في الماء.', grade: 'الصف الأول الابتدائي', lesson: 'لوحتي الجديدة',
    source: 'نص نشيد لوحتي الجديدة – ABASS ACADEMY؛ شرح المعنى من إعداد المعلم.',
  },

];

export type DictionarySearchResult = {
  matches: DictionaryEntry[];
  related: Array<{ entry: DictionaryEntry; relation: 'مرادف' | 'مضاد' | 'مرادف ومضاد' }>;
};

function normalizedTerm(value: string): string {
  return normAr(value).replace(/^ال(?=.{2,}$)/, '');
}

/** يطابق الكلمة والجذر فقط؛ المرادف والمضاد لا يحلان محل المدخل الأصلي. */
export function searchDictionary(query: string): DictionaryEntry[] {
  const normalized = normalizedTerm(query);
  if (!normalized) return [];

  return dictionaryEntries
    .map((entry) => {
      const word = normalizedTerm(entry.word);
      const root = normAr(entry.root ?? '').replace(/\s+/g, '');
      const compactQuery = normalized.replace(/\s+/g, '');
      const rank = word === normalized ? 0
        : word.includes(normalized) || normalized.includes(word) ? 1
        : root && (root.includes(compactQuery) || compactQuery.includes(root)) ? 2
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
