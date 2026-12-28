import { normAr } from '@/lib/ar';
import { dictionaryEntries, type DictionaryEntry } from '@/lib/dictionary';

const DICTIONARY_INTENT = /(معني|معنى|مفرد|جمع|مرادف|مضاد|جذر|نوع الكلمه|نوع كلمة|ما المقصود|تعريف)/;

function normalizedWord(value: string): string {
  const normalized = normAr(value);
  return normalized.startsWith('ال') && normalized.length > 2
    ? normalized.slice(2)
    : normalized;
}

export function findDictionaryAnswer(question: string): string | null {
  const normalizedQuestion = normAr(question);
  if (!DICTIONARY_INTENT.test(normalizedQuestion)) return null;

  // Match complete question tokens only. Substring matching used to mistake
  // intent words such as "معنى" and "كلمة" for dictionary entries.
  const ignoredTokens = new Set(['ما', 'معني', 'كلمه', 'المقصود', 'من', 'هو', 'هي']);
  const questionTokens = new Set(
    normalizedQuestion
      .split(/[^\\u0621-\\u064A]+/u)
      .map((token) => normalizedWord(token))
      .filter((token) => token.length > 1 && !ignoredTokens.has(token)),
  );

  const matches = dictionaryEntries
    .map((entry) => ({ entry, score: questionTokens.has(normalizedWord(entry.word)) ? normalizedWord(entry.word).length : 0 }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map((item) => item.entry);

  if (!matches.length) {
    return 'لم أجد الكلمة المطلوبة في القاموس الموثق للأكاديمية. اكتب الكلمة وحدها أو راجع المعلم لإضافة معناها بعد التحقق من مصدر معتمد.';
  }

  const asksMorphology = /(مفرد|جمع|مرادف|مضاد|جذر|نوع الكلمه|نوع كلمة)/.test(normalizedQuestion);
  const sections = matches.map((entry: DictionaryEntry) => {
    const lines = [`**الكلمة: ${entry.word}**`];
    if (!asksMorphology || /(معني|معنى|تعريف|المقصود)/.test(normalizedQuestion)) {
      lines.push(`المعنى: ${entry.meaning}`);
    }
    if (entry.singular) lines.push(`المفرد: ${entry.singular}`);
    if (entry.plural) lines.push(`الجمع: ${entry.plural}`);
    if (entry.kind) lines.push(`النوع: ${entry.kind}`);
    if (entry.root) lines.push(`الجذر: ${entry.root}`);
    if (entry.synonym) lines.push(`المرادف: ${entry.synonym}`);
    if (entry.antonym) lines.push(`المضاد: ${entry.antonym}`);
    if (entry.example) lines.push(`مثال: ${entry.example}`);
    if (entry.source) lines.push(`المصدر الدراسي: ${entry.source}`);
    if (entry.lexicalMeaning) {
      lines.push(`المعنى المعجمي في القاموس المحيط: ${entry.lexicalMeaning}`);
      if (entry.lexicalRoot) lines.push(`الجذر المعجمي: ${entry.lexicalRoot}`);
      if (entry.lexicalSource) lines.push(`توثيق المادة: ${entry.lexicalSource}`);
    }
    return lines.join('\n');
  });

  return [
    'إليك نتيجة القاموس العربي في ABASS ACADEMY:',
    '',
    ...sections,
    '',
    'إذا كانت الكلمة من درس محدد، اكتب اسم الدرس لأبحث في محتواه المنشور أيضًا.'
  ].join('\n');
}

export function buildLessonReply(
  lessons: Array<{
    title: string;
    description: string;
    ruleText: string;
    body: string;
    courseTitle: string;
    grade: string;
  }>
): string {
  if (!lessons.length) {
    return 'لم أجد درسًا منشورًا يطابق سؤالك في صفك. اكتب عنوان الدرس كما يظهر في الأكاديمية، أو راجع المعلم للتأكد من إضافة المحتوى.';
  }

  const lesson = lessons[0];
  const content = [lesson.description, lesson.ruleText, lesson.body]
    .filter(Boolean)
    .join('\n\n')
    .slice(0, 2600);

  return [
    `وجدت الدرس الأقرب لسؤالك: **${lesson.title}**`,
    `الصف: ${lesson.grade || 'غير محدد'} — الكورس: ${lesson.courseTitle || 'غير محدد'}`,
    '',
    content || 'هذا الدرس منشور، لكن لا يحتوي حاليًا على شرح نصي محفوظ.',
    '',
    'هذه المعلومات من محتوى الدرس المنشور في الأكاديمية. لم أضف قاعدة أو معلومة من خارج المحتوى. اسأل عن نقطة محددة لأبحث عنها داخل الدرس.'
  ].join('\n');
}
