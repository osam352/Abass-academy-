'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

type Row = { w: string; note: string };

type Slide = {
  kicker?: string;
  title: string;
  source?: string;
  lead?: string;
  points?: string[];
  rows?: Row[];
  note?: string;
  exercise?: { q: string; a: string };
};

const SLIDES: Slide[] = [
  {
    kicker: 'نحو الوحدة الأولى',
    title: 'المعرب والمبني',
    lead: 'الصف الثاني الإعدادي — الترم الأول',
    note: 'كل المحتوى في الشرائح دي من كتاب الوزارة: صفحات ٢٣ و٢٤ و٢٥ (المعرب والمبني من الأسماء والحروف)، وصفحات ٣٧ و٣٨ و٣٩ (المعرب والمبني من الأفعال).',
  },
  {
    kicker: 'فكرة الدرس',
    title: 'كل كلمة في آخرها حركة… إمتى بتتغير وإمتى لأ؟',
    points: [
      'في آخر كل كلمة حركة: ضمة، فتحة، كسرة، أو سكون.',
      'لو الحركة دي بتتغير لما الكلمة تتقل في الجملة من مكان لمكان → الكلمة معربة.',
      'ولو الحركة دي بتفضل زي ما هي مهما اتغير موقعها → الكلمة مبنية.',
    ],
    note: 'ده الدرس كله في سطرين. اللي جاي تفصيل وتدريب على الفكرة دي.',
  },
  {
    kicker: 'تعريف',
    title: 'الإعراب',
    lead: 'الإعراب هو: تغيُّر ضبط آخر الكلمة بتغيُّر موقعها الإعرابي في الجملة.',
    points: [
      '«موقعها الإعرابي» يعني: مبتدأ، خبر، فاعل، مفعول به… إلخ.',
      'لما الموقع يتغير، الحركة اللي على آخر الكلمة تتغير معاه.',
    ],
    source: 'كتاب الوزارة — صفحة ٢٣',
  },
  {
    kicker: 'مثال',
    title: 'كلمة «الوطن» في ثلاث مواقع مختلفة',
    rows: [
      { w: 'الوطنُ', note: 'مرفوع — علامته الضمة' },
      { w: 'الوطنَ', note: 'منصوب — علامته الفتحة' },
      { w: 'الوطنِ', note: 'مجرور — علامته الكسرة' },
    ],
    note: 'من أمثلة الكتاب: «لن نفرِّط في شِبْرٍ من أرض الوطنِ». الكلمة واحدة، اللي اتغير هو حركة آخرها بتغير موقعها.',
    source: 'كتاب الوزارة — صفحة ٢٣',
  },
  {
    kicker: 'تعريف',
    title: 'البناء',
    lead: 'البناء هو: لزوم آخر الكلمة ضبطًا واحدًا، لا يتغير بتغير موقعها الإعرابي في الجملة.',
    points: [
      'يعني الحركة اللي على آخر الكلمة ثابتة، مش بتتأثر بموقعها.',
      'الكلمة المبنية مبنية على حركة معينة، وممكن يكون لها «محل» من الإعراب (زي الضمير في محل رفع مبتدأ).',
    ],
    source: 'كتاب الوزارة — صفحة ٢٣',
  },
  {
    kicker: 'مثال',
    title: 'كلمة «هؤلاء»',
    lead: '«هؤلاء» من أمثلة الكتاب، وجت في ثلاث جمل في مواقع مختلفة، وآخرها ثابت في الثلاثة.',
    points: [
      '«هؤلاء الجنودُ يدافعون عن الوطن» — في محل رفع مبتدأ.',
      '«كرَّمنا هؤلاء الجنودَ» — في محل نصب مفعول به.',
      '«أثنينا على هؤلاء الجنودِ» — في محل جر بحرف الجر.',
      'في الحالات التلاتة الحركة الأخيرة ما اتغيرتش → مبنية.',
    ],
    source: 'كتاب الوزارة — صفحة ٢٣',
  },
  {
    kicker: 'تدريب',
    title: 'سؤال سريع',
    exercise: {
      q: 'كلمة «نحن» في جملة «علينا نحن أبناءَ الحاضر أن نصون العهد» — معربة ولا مبنية؟',
      a: 'مبنية. «نحن» ضمير، والضمائر كلها مبنية، ومكانها في الجملة ما بيغيّرش آخرها.',
    },
    source: 'كتاب الوزارة — صفحة ٢٤',
  },
  {
    kicker: 'الأسماء',
    title: 'القاعدة: الأسماء كلها معربة… إلا ستة',
    lead: 'جميع الأسماء معربة، ما عدا: الضمائر — أسماء الإشارة — الأسماء الموصولة — الأسماء الاستفهامية — أسماء الشرط — بعض الظروف.',
    note: 'الشريحة الجاية واللي بعدها بنفصّل الستة دول واحد واحد، وبعدهم الحروف والأفعال.',
    source: 'كتاب الوزارة — صفحة ٢٤',
  },
  {
    kicker: '١ — من الأسماء المبنية',
    title: 'الضمائر',
    points: [
      'الضمائر كلها مبنية: أنا، نحن، أنتَ، أنتِ، هو، هي، هم، هنّ…',
      'وكمان ضمائر متصلة: تاء الفاعل، كاف الخطاب، هاء الغيبة، ياء المتكلم، نا الفاعلين.',
      'مثال من الكتاب: «علينا نحن أبناءَ الحاضر أن نصون العهد».',
    ],
    note: 'الضمير بيتبني على حركة ثابتة، وبنقول مكانه: في محل رفع / نصب / جر.',
    source: 'كتاب الوزارة — صفحة ٢٤',
  },
  {
    kicker: '٢ — من الأسماء المبنية',
    title: 'أسماء الإشارة',
    points: [
      'مبنية: هذا، هذه، هؤلاء، ذلك، تلك، أولئك.',
      'مثال من الكتاب: «لتبنِ مستقبلًا يليق بتاريخ هذا الوطن العظيم».',
      '«هؤلاء» مبنية على الكسر، و«هذا» مبنية على السكون.',
    ],
    note: 'استثناء في الكتاب: «هذين» و«هاتين» يُعربان إعراب المثنى (يعني معربتان: بالألف رفعًا وبالياء نصبًا وجرًّا).',
    source: 'كتاب الوزارة — صفحة ٢٤',
  },
  {
    kicker: '٣ — من الأسماء المبنية',
    title: 'الأسماء الموصولة',
    points: [
      'مبنية: الذي، التي، الذين، اللاتي، اللائي.',
      'مثال من الكتاب: «الجندي المصري الذي يحب وطنه».',
      '«الذي» مبنية على السكون في محل رفع أو نصب أو جر حسب موقعها.',
    ],
    note: 'استثناء في الكتاب: «اللذين» و«اللتين» يُعربان إعراب المثنى.',
    source: 'كتاب الوزارة — صفحة ٢٤',
  },
  {
    kicker: '٤ — من الأسماء المبنية',
    title: 'الأسماء الاستفهامية',
    points: [
      'مبنية: مَن، ما، كيف، متى، أين، كم، ماذا.',
      'مثال من الكتاب: «كيف نرتقى بوطننا الغالي؟» — «كيف» اسم استفهام مبني.',
    ],
    note: 'استثناء في الكتاب: «أي» في الاستفهام تُعرب (معربة) وليست مبنية.',
    source: 'كتاب الوزارة — صفحتان ٢٤ و٢٥',
  },
  {
    kicker: '٥ — من الأسماء المبنية',
    title: 'أسماء الشرط',
    points: [
      'مبنية: مَن، ما، مهما، متى، أين.',
      'مثال من الكتاب: «مَن يحب وطنه يعمل بجد».',
    ],
    note: 'استثناء في الكتاب: «أي» في الشرط تُعرب (معربة).',
    source: 'كتاب الوزارة — صفحتان ٢٤ و٢٥',
  },
  {
    kicker: '٦ — من الأسماء المبنية',
    title: 'بعض الظروف',
    points: [
      'ظروف مبنية: حيث، أمسِ، الآنَ، مُذ، منذ، قَطّ.',
      'مثال من الكتاب: «نفخر بمعركة أكتوبر حيث…» — «حيث» ظرف مبني.',
    ],
    note: 'الكتاب نص على «بعض الظروف» مش كلها، فاللي بيتحفظ الأمثلة دي.',
    source: 'كتاب الوزارة — صفحة ٢٤',
  },
  {
    kicker: 'الحروف',
    title: 'الحروف كلها مبنية',
    lead: 'جميع الحروف مبنية، ولا محل لها من الإعراب.',
    points: [
      'حروف الجر: مِن، في، على، الباء، اللام.',
      'الحروف الناسخة: إنَّ، أنَّ، كأنَّ، لكنَّ، لعلَّ.',
      'حروف العطف والاستفهام والشرط… كلها مبنية.',
    ],
    note: '«لا محل لها من الإعراب» يعني مش بنقول مرفوعة ولا منصوبة ولا مجرورة.',
    source: 'كتاب الوزارة — صفحة ٢٤',
  },
  {
    kicker: 'الأفعال — ١',
    title: 'الفعل الماضي مبني دائمًا',
    lead: 'الفعل الماضي لا يُعرب أبدًا. وعلامات بنائه: الفتح، والضم، والسكون.',
    rows: [
      { w: 'الفتح', note: 'زي: «تخرَّجَ» — مبني على الفتح' },
      { w: 'الضم', note: 'زي: «جعلوا» — مبني على الضم (اتصلت به واو الجماعة)' },
      { w: 'السكون', note: 'زي: «تَسابَقْنا» — مبني على السكون (اتصلت به نا الفاعلين)' },
    ],
    source: 'كتاب الوزارة — صفحتان ٣٧ و٣٨',
  },
  {
    kicker: 'الأفعال — ٢',
    title: 'فعل الأمر مبني دائمًا',
    lead: 'فعل الأمر مبني دائمًا على ما يُجزم به مضارعه.',
    rows: [
      { w: 'السكون', note: 'زي: «افتخرْ» — مبني على السكون' },
      { w: 'حذف حرف العلة', note: 'زي: «ارقُ» — مبني على حذف حرف العلة' },
      { w: 'حذف النون', note: 'زي: «اغتنِ» — مبني على حذف النون' },
    ],
    source: 'كتاب الوزارة — صفحتان ٣٧ و٣٨',
  },
  {
    kicker: 'الأفعال — ٣',
    title: 'الفعل المضارع معرب… إلا في حالتين',
    lead: 'المضارع يُرفع ويُنصب ويُجزم، إلا إذا اتصل بآخره نون النسوة أو نون التوكيد.',
    rows: [
      { w: 'يُرفع', note: 'زي: «يشملون» — مرفوع بثبوت النون' },
      { w: 'يُنصب', note: 'زي: «لن يرضى» — منصوب بالفتحة' },
      { w: 'يُجزم', note: 'زي: «لم يَرْتَضِ» — مجزوم بحذف حرف العلة' },
      { w: 'الحالة ١: نون النسوة', note: 'يُبنى على السكون — زي: «يحقِّقْن»' },
      { w: 'الحالة ٢: نون التوكيد', note: 'يُبنى على الفتح — زي: «لأدافعنَّ»' },
    ],
    source: 'كتاب الوزارة — صفحتان ٣٧ و٣٨',
  },
  {
    kicker: 'علامات الإعراب',
    title: 'العلامات الأصلية',
    rows: [
      { w: 'الضمة', note: 'علامة الرفع' },
      { w: 'الفتحة', note: 'علامة النصب' },
      { w: 'الكسرة', note: 'علامة الجر' },
      { w: 'السكون', note: 'علامة الجزم' },
    ],
    note: 'دي الأصل، واللي جاي العلامات الفرعية اللي بتقوم مقامها.',
    source: 'كتاب الوزارة — صفحات ٢٣ و٣٧ و٣٨',
  },
  {
    kicker: 'علامات الإعراب',
    title: 'العلامات الفرعية — بمثال من الكتاب',
    rows: [
      { w: 'الواو', note: '«المصريون» — جمع مذكر سالم مرفوع بالواو' },
      { w: 'الألف', note: '«الجنديان» — مثنى مرفوع بالألف' },
      { w: 'الياء', note: '«هذين القائدين» — مثنى مجرور بالياء' },
      { w: 'الكسرة', note: '«الفدائيَّاتِ» — جمع مؤنث سالم منصوب بالكسرة' },
      { w: 'ثبوت النون', note: '«يوصيانِ» — مضارع مرفوع بثبوت النون' },
      { w: 'حذف النون', note: '«يُهانوا» — مضارع منصوب بحذف النون' },
      { w: 'حذف حرف العلة', note: '«لم يَرْتَضِ» — مضارع مجزوم بحذف حرف العلة' },
    ],
    source: 'كتاب الوزارة — صفحات ٢٤ و٢٥ و٣٨',
  },
  {
    kicker: 'إعراب كلمة كلمة',
    title: 'مثال كامل من الكتاب',
    lead: '«هذا الجنديُّ المصريُّ معروفٌ بشجاعته»',
    rows: [
      { w: 'هذا', note: 'اسم إشارة مبني على السكون في محل رفع مبتدأ' },
      { w: 'الجنديُّ', note: 'خبر مرفوع وعلامة رفعه الضمة' },
      { w: 'المصريُّ', note: 'صفة مرفوعة وعلامة رفعها الضمة' },
      { w: 'معروفٌ', note: 'خبر ثانٍ مرفوع وعلامة رفعه الضمة' },
      { w: 'بشجاعته', note: 'الباء حرف جر مبني، و«شجاعة» اسم مجرور بالكسرة، والهاء ضمير مبني في محل جر' },
    ],
    source: 'كتاب الوزارة — صفحة ٢٥',
  },
  {
    kicker: 'تدريب ١',
    title: 'معرب ولا مبني؟',
    exercise: {
      q: 'حدّد: أمسِ — يكتبُ — هؤلاء — الكتابُ',
      a: 'أمسِ: ظرف مبني. يكتبُ: فعل مضارع معرب (مرفوع بالضمة). هؤلاء: اسم إشارة مبني. الكتابُ: اسم معرب (مرفوع بالضمة).',
    },
  },
  {
    kicker: 'تدريب ٢',
    title: 'أعرب اللي تحته خط',
    exercise: {
      q: '«إنَّ أخاك ذو مروءة» — أعرب: أخاك، ذو.',
      a: 'أخاك: اسم «إنَّ» منصوب وعلامة نصبه الألف لأنه من الأسماء الخمسة، والكاف ضمير مبني في محل جر مضاف إليه. ذو: خبر «إنَّ» مرفوع وعلامة رفعه الواو لأنه من الأسماء الخمسة.',
    },
    source: 'كتاب الوزارة — صفحة ٢٤',
  },
  {
    kicker: 'تدريب ٣',
    title: 'الفعل ده معرب ولا مبني؟',
    exercise: {
      q: '«لن يَرْتَضِ المصريون أن يُهانوا» — أعرب الفعلين: يَرْتَضِ، يُهانوا.',
      a: 'يَرْتَضِ: مضارع منصوب بـ«لن» وعلامة نصبه حذف حرف العلة. يُهانوا: مضارع منصوب بـ«أن» وعلامة نصبه حذف النون.',
    },
    source: 'كتاب الوزارة — صفحتان ٣٧ و٣٨',
  },
  {
    kicker: 'خلاصة',
    title: 'اللي لازم يثبت في دمك',
    points: [
      'الأسماء: معربة كلها، ما عدا الضمائر وأسماء الإشارة والموصولة والاستفهامية والشرط وبعض الظروف.',
      'الأفعال: الماضي والأمر مبنيان دايماً، والمضارع معرب إلا مع نون النسوة ونون التوكيد.',
      'الحروف: كلها مبنية ولا محل لها من الإعراب.',
      'لو الحركة الأخيرة بتتغير بتغير الموقع → معرب. لو ثابتة → مبني.',
    ],
    note: 'المصدر: كتاب الوزارة — الصف الثاني الإعدادي، الترم الأول، صفحات ٢٣–٢٥ و٣٧–٣٩.',
  },
];

export function MurabMabniSlides({ initialSlide = 0 }: { initialSlide?: number } = {}) {
  const [index, setIndex] = useState(() => Math.min(Math.max(initialSlide, 0), SLIDES.length - 1));
  const [openAnswer, setOpenAnswer] = useState(false);
  const touchX = useRef<number | null>(null);
  const total = SLIDES.length;

  const go = useCallback((next: number) => {
    setIndex((current) => Math.min(Math.max(next, 0), total - 1));
    setOpenAnswer(false);
  }, [total]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') go(index + 1);
      if (event.key === 'ArrowRight') go(index - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, index]);

  const slide = SLIDES[index];

  return (
    <section dir="rtl" className="overflow-hidden rounded-2xl border border-navy/15 bg-white shadow-sm">
      <div className="flex flex-col gap-2 bg-navy px-4 py-3 text-white sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <h2 className="text-base font-extrabold leading-7 sm:text-lg">شرائح تفاعلية: المعرب والمبني</h2>
        <span className="w-fit rounded-full bg-white/15 px-3 py-1 text-xs font-bold sm:text-sm">
          شريحة {index + 1} من {total}
        </span>
      </div>

      <div
        onTouchStart={(event) => { touchX.current = event.touches[0]?.clientX ?? null; }}
        onTouchEnd={(event) => {
          const start = touchX.current;
          touchX.current = null;
          if (start == null) return;
          const delta = (event.changedTouches[0]?.clientX ?? start) - start;
          if (Math.abs(delta) < 50) return;
          go(index + (delta > 0 ? -1 : 1));
        }}
        className="min-h-[340px] space-y-4 px-4 py-5 sm:min-h-[380px] sm:px-6 sm:py-6"
      >
        {slide.kicker ? (
          <div className="text-sm font-bold text-gold-600">{slide.kicker}</div>
        ) : null}
        <h3 className="text-xl font-extrabold leading-9 text-navy sm:text-2xl sm:leading-10">{slide.title}</h3>

        {slide.lead ? <p className="text-lg leading-9 text-slate-800 sm:text-xl sm:leading-10">{slide.lead}</p> : null}

        {slide.points?.length ? (
          <ul className="space-y-3">
            {slide.points.map((point, i) => (
              <li key={i} className="flex gap-2 text-base leading-8 text-slate-800 sm:text-lg sm:leading-9">
                <span className="mt-1 shrink-0 text-gold-600">◆</span>
                <span>{point}</span>
              </li>
            ))}
          </ul>
        ) : null}

        {slide.rows?.length ? (
          <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
            {slide.rows.map((row, i) => (
              <div key={i} className="grid grid-cols-1 gap-1 bg-slate-50/60 px-3 py-3 sm:grid-cols-[minmax(120px,180px)_1fr] sm:items-center sm:gap-4 sm:px-4">
                <div className="text-lg font-extrabold text-navy sm:text-xl">{row.w}</div>
                <div className="text-base leading-8 text-slate-700 sm:text-lg">{row.note}</div>
              </div>
            ))}
          </div>
        ) : null}

        {slide.note ? (
          <p className="rounded-xl bg-gold-50 px-3 py-3 text-sm leading-7 text-slate-800 sm:px-4 sm:text-base sm:leading-8">{slide.note}</p>
        ) : null}

        {slide.exercise ? (
          <div className="space-y-3 rounded-xl border border-navy/15 bg-navy-50 px-3 py-4 sm:px-4">
            <div className="text-base font-bold leading-8 text-navy sm:text-lg">{slide.exercise.q}</div>
            {openAnswer ? (
              <div className="rounded-lg bg-white px-3 py-3 text-base leading-8 text-slate-800 sm:text-lg">{slide.exercise.a}</div>
            ) : null}
            <button type="button" onClick={() => setOpenAnswer((v) => !v)} className="btn-gold w-full sm:w-auto">
              {openAnswer ? 'اخفِ الإجابة' : 'شوف الإجابة'}
            </button>
          </div>
        ) : null}

        {slide.source ? <p className="text-xs text-slate-500 sm:text-sm">المصدر: {slide.source}</p> : null}
      </div>

      <div className="h-1.5 w-full bg-slate-100">
        <div className="h-full bg-gold transition-all" style={{ width: `${((index + 1) / total) * 100}%` }} />
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 sm:px-6">
        <button type="button" onClick={() => go(index - 1)} disabled={index === 0} className="btn disabled:opacity-40">
          السابق →
        </button>
        <span dir="ltr" className="text-sm font-bold text-slate-600">{index + 1} / {total}</span>
        <button type="button" onClick={() => go(index + 1)} disabled={index === total - 1} className="btn disabled:opacity-40">
          ← التالي
        </button>
      </div>
    </section>
  );
}
