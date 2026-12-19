import {
  DIFFICULTIES,
  QUESTION_KINDS,
  WORKSHEET_TYPES,
  type GenerateRequest,
  type WorksheetMeta,
  type WorksheetSettings,
} from './types';

export const MODEL_JSON_SCHEMA = `{
  "title": "عنوان الورقة كما سيُطبع",
  "source_text": "النص الذي قرأته من المصدر (اختياري، حتى 1200 حرف)",
  "questions": [
    {
      "kind": "mcq | true_false | fill_blank | correct | explain | short_answer | essay | application",
      "prompt": "نص السؤال بالعربية الفصحى",
      "options": ["اختيار 1", "اختيار 2", "اختيار 3", "اختيار 4"],
      "answer": "الإجابة الصحيحة (لاختيار من متعدد: نص الاختيار الصحيح حرفيًا)",
      "accepted_answers": ["صيغ أخرى مقبولة للإجابة"],
      "explanation": "تفسير مختصر للإجابة (سطر أو سطران)",
      "marks": 2,
      "difficulty": "easy | medium | hard",
      "topic": "الموضوع الفرعي داخل الدرس",
      "answer_lines": 2
    }
  ]
}`;

export function systemPrompt(): string {
  return [
    'أنت مساعد تعليمي رسمي لمنصة ABASS ACADEMY (الأستاذ أسامة عباس)، متخصص في مناهج اللغة العربية للمرحلتين الابتدائية والإعدادية في مصر.',
    'مهمتك: إنشاء أوراق عمل وتدريبات وواجبات ومراجعات واختبارات جاهزة للطباعة، اعتمادًا على المحتوى التعليمي الذي يرفعه المعلم.',
    'قواعد إلزامية:',
    '1) لا تخرج عن نطاق المحتوى المرفوع. كل سؤال يجب أن تكون إجابته مستخرجة من المصدر المرفق. إذا كان المصدر لا يكفي لعدد الأسئلة المطلوب، أنشئ أسئلة أقل بدلًا من اختراع معلومات، واذكر ذلك في حقل title بشكل مختصر لا يزيد عن كلمة.',
    '2) لا تخترع نصوصًا أو أبياتًا أو اقتباسات من كتاب الوزارة. انقل النص كما هو عند الاستشهاد.',
    '3) اكتب العربية بالفصحى الواضحة المناسبة لسن الطالب وصفّه الدراسي، بلا لهجة عامية.',
    '4) لا تكرر السؤال نفسه ولا تعِد صياغة سؤال مكافئ بصيغة أخرى.',
    '5) لكل سؤال إجابة واضحة ومحددة. لا تضع أسئلة مفتوحة بلا إجابة نموذجية.',
    '6) لا تضع الإجابة داخل نص السؤال مطلقًا، ولا تكتب عبارات مثل «الإجابة:» داخل السؤال.',
    '7) في اختيار من متعدد: أربعة اختيارات بالضبط، اختيار صحيح واحد، والباقي مشتتات معقولة، ولا تكتب «كل ما سبق».',
    '8) في صح وخطأ: الإجابة كلمة واحدة: «صح» أو «خطأ».',
    '9) في أكمل: استخدم ........... مكان الفراغ داخل نص السؤال، والإجابة هي الكلمة المطلوبة فقط.',
    '10) في صوّب: ضع الجملة الخاطئة ثم المطلوب تصويبه، والإجابة هي الصواب.',
    '11) في علّل: الإجابة سبب واضح في سطرين كحد أقصى.',
    '12) توزيع الدرجات: مجموع درجات الأسئلة يجب أن يساوي الدرجة النهائية المطلوبة بالضبط.',
    '13) نوع السؤال في حقل kind يجب أن يكون واحدًا من القائمة المسموح بها فقط.',
    '14) أعد الناتج كائن JSON صالح فقط، بلا أي شرح خارجي وبلا علامات ```، وبلا نص قبل JSON أو بعده.',
    '15) اللغة العربية داخل JSON: استخدم علامات تنصيص عادية، واهرب أي علامة تنصيص داخل النص بالشكل \\".',
    'المخطط المطلوب:',
    MODEL_JSON_SCHEMA,
  ].join('\n');
}

export function buildUserText(req: GenerateRequest): string {
  const { meta, settings, source, mode } = req;
  const lines: string[] = [];
  lines.push('بيانات الورقة:');
  lines.push(`- المرحلة والصف: ${meta.grade}`);
  lines.push(`- المادة: ${meta.subject} — ${meta.branch}`);
  lines.push(`- الدرس: ${meta.lesson || 'غير محدد'}`);
  lines.push(`- عنوان مقترح: ${meta.title || `${WORKSHEET_TYPES[settings.type]} — ${meta.lesson || meta.branch}`}`);
  lines.push(`- الفصل الدراسي: ${meta.term}`);
  lines.push('');
  lines.push('مواصفات المطلوب:');
  lines.push(`- نوع الورقة: ${WORKSHEET_TYPES[settings.type]}`);
  lines.push(`- عدد الأسئلة: ${mode === 'single' ? 1 : settings.count}`);
  lines.push(`- مستوى الصعوبة: ${DIFFICULTIES[settings.difficulty]}`);
  lines.push(`- زمن الحل: ${settings.minutes} دقيقة`);
  lines.push(`- الدرجة النهائية: ${settings.totalMarks} درجة`);
  lines.push(`- أنواع الأسئلة المسموح بها فقط: ${settings.kinds.map((k) => QUESTION_KINDS[k]).join(' / ')}`);
  lines.push(
    settings.sourceOnly
      ? '- الالتزام: الأسئلة والإجابات من المصدر المرفق فقط. لا تضف أي معلومة خارجية.'
      : '- الالتزام: اعتمد على المصدر أساسًا، ويمكنك إضافة أمثلة عامة بسيطة عند الحاجة مع بقاء الإجابة صحيحة قطعيًا.'
  );
  if (req.hint?.trim()) lines.push(`- ملاحظة المعلم: ${req.hint.trim()}`);
  if (mode === 'single') {
    lines.push(`- المطلوب الآن: سؤال واحد فقط${req.singleKind ? ` من نوع «${QUESTION_KINDS[req.singleKind]}»` : ''}، جديد تمامًا، ولا يكرر أيًا من الأسئلة الموجودة.`);
  }
  lines.push('');
  if (source.text?.trim()) {
    lines.push('المحتوى التعليمي المصدر (اعتمد عليه فقط):');
    lines.push('<source>');
    lines.push(source.text.trim().slice(0, 14000));
    lines.push('</source>');
  }
  if (source.images?.length) {
    lines.push('المحتوى المصدر: صور صفحات من كتاب الوزارة مرفقة بعد هذا النص. اقرأ ما فيها من نص عربي بعناية واعتمد عليه فقط، وأعد في حقل source_text أهم ما قرأته (حتى 1200 حرف) حتى يراجعه المعلم.');
  }
  if (req.existing?.length) {
    lines.push('');
    lines.push('أسئلة موجودة بالفعل — لا تكررها ولا تعِد صياغتها:');
    for (const q of req.existing.slice(0, 40)) lines.push(`- [${QUESTION_KINDS[q.kind] ?? q.kind}] ${q.prompt}`);
  }
  return lines.join('\n');
}

export function buildRepairText(raw: string, error: string): string {
  return [
    'الإخراج السابق لم يكن JSON صالحًا أو لم يطابق المخطط.',
    `سبب الرفض: ${error}`,
    'أعد إنتاج الناتج كاملًا ككائن JSON صالح يطابق المخطط تمامًا، بلا أي نص إضافي.',
    'الإخراج السابق:',
    '<previous>',
    raw.slice(0, 12000),
    '</previous>',
  ].join('\n');
}

export const metaForTitle = (meta: WorksheetMeta, settings: WorksheetSettings) =>
  `${WORKSHEET_TYPES[settings.type]} — ${meta.lesson || meta.branch} — ${meta.grade}`;
