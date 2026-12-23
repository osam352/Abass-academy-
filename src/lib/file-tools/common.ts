/**
 * أدوات مساعدة نقية لصفحة «فايل تونز» — بلا DOM، تعمل في المتصفح وفي الاختبارات.
 * كل الرسائل هنا عربية لأنها تظهر للمعلم مباشرة.
 */

export type TextStats = { chars: number; charsNoSpaces: number; words: number; lines: number; paragraphs: number };

const UNITS = ['بايت', 'كيلوبايت', 'ميجابايت', 'جيجابايت'];

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 بايت';
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const rounded = unit === 0 || value >= 10 ? Math.round(value) : Math.round(value * 10) / 10;
  return `${rounded} ${UNITS[unit]}`;
}

/** اسم ملف آمن للتنزيل: بلا امتداد ولا رموز ممنوعة. */
export function safeBaseName(name: string): string {
  const base = String(name || '')
    .replace(/\.(pdf|png|jpe?g|webp|gif|bmp|tiff?|txt)$/i, '')
    .replace(/[\\/:*?"<>|\n\r\t]+/g, ' ')
    .trim();
  return base || 'ملف';
}

export function isPdfName(name: string, type?: string): boolean {
  return /pdf/i.test(type ?? '') || /\.pdf$/i.test(name ?? '');
}

export function isImageName(name: string, type?: string): boolean {
  return /^image\//i.test(type ?? '') || /\.(png|jpe?g|webp|gif|bmp|tiff?)$/i.test(name ?? '');
}

/** توقيع PDF في أول البايتات: %PDF- */
export function looksLikePdf(bytes: Uint8Array): boolean {
  if (bytes.length < 5) return false;
  return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
}

/**
 * يقرأ نطاقات الصفحات: «1-3» أو «5» أو «2,4,6» أو «8-».
 * يرجّع أرقام الصفحات مرتبة وبلا تكرار، أو يرمي رسالة عربية مفهومة.
 */
export function parsePageRanges(input: string, pageCount: number): number[] {
  const raw = String(input ?? '').trim();
  if (!raw) throw new Error('اكتب أرقام الصفحات المطلوبة، مثال: 1-3 أو 5 أو 2,4,6.');
  if (!Number.isFinite(pageCount) || pageCount < 1) throw new Error('عدد صفحات الملف غير معروف. اختار الملف تاني.');
  const parts = raw.replace(/\s+/g, '').split(/[,،]/).filter(Boolean);
  const picked: number[] = [];
  for (const part of parts) {
    const match = part.match(/^(\d+)(?:-(\d+))?$/);
    if (!match) throw new Error('صيغة النطاق غير مفهومة. اكتب مثلًا 1-3 أو 5 أو 2,4,6.');
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : start;
    if (start < 1 || end < 1) throw new Error('رقم الصفحة يبدأ من 1، مفيش صفحة رقم 0.');
    if (end < start) throw new Error(`النطاق «${part}» مقلوب: لازم يبدأ بالصفحة الأصغر.`);
    if (end > pageCount) throw new Error(`الملف فيه ${pageCount} صفحة بس، فمفيش صفحة رقم ${end}.`);
    for (let page = start; page <= end; page += 1) {
      if (!picked.includes(page)) picked.push(page);
    }
  }
  if (!picked.length) throw new Error('مفيش صفحات محددة.');
  return picked.sort((a, b) => a - b);
}

export function textStats(text: string): TextStats {
  const value = String(text ?? '');
  const words = value.trim() ? value.trim().split(/\s+/).filter(Boolean).length : 0;
  const lines = value ? value.split(/\r\n|\r|\n/).length : 0;
  const paragraphs = value.trim() ? value.trim().split(/\n\s*\n/).filter((p) => p.trim()).length : 0;
  return {
    chars: value.length,
    charsNoSpaces: value.replace(/\s/g, '').length,
    words,
    lines,
    paragraphs,
  };
}

/** يشيل المسافات الزائدة: مسافة واحدة بين الكلمات، وبلا مسافات في آخر السطور. */
export function tidySpaces(text: string): string {
  return String(text ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\r?\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** يحذف السطور الفاضية تمامًا. */
export function dropEmptyLines(text: string): string {
  return String(text ?? '')
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .join('\n');
}

export type CaseMode = 'upper' | 'lower' | 'title' | 'sentence';

export function changeCase(text: string, mode: CaseMode): string {
  const value = String(text ?? '');
  if (mode === 'upper') return value.toUpperCase();
  if (mode === 'lower') return value.toLowerCase();
  if (mode === 'title') {
    return value.replace(/(^|\s)(\S)/g, (_all, space: string, letter: string) => space + letter.toUpperCase());
  }
  return value
    .toLowerCase()
    .replace(/(^|[.!?؟\n]\s*)(\S)/g, (_all, lead: string, letter: string) => lead + letter.toUpperCase());
}

/** ناتج الملف النصي بترميز يفهمه Notepad على ويندوز. */
export function textFileContent(text: string): string {
  return `\ufeff${String(text ?? '')}`;
}

const MESSAGES = {
  password: 'الملف محمي بكلمة مرور. افتحه على جهازك وشيل كلمة المرور الأول، وبعدها ارفعه هنا تاني.',
  broken: 'تعذّر فتح الملف: ممكن يكون تالف أو مش ملف PDF سليم. جرّب ملف تاني أو أصلحه من قارئ PDF الأول.',
  noPages: 'الملف مفيهوش صفحات قابلة للقراءة.',
  image: 'تعذّرت قراءة الصورة. جرّب صورة بصيغة JPG أو PNG.',
  engine: 'تعذّر تشغيل محرك قراءة PDF في المتصفح. حدّث الصفحة وجرّب تاني، ولو كررت المشكلة جرّب متصفح تاني.',
  empty: 'مفيش ملفات مختارة. اختار الملف الأول.',
} as const;

/** يحوّل أي خطأ لرسالة عربية مفهومة للمعلم، من غير أي نص إنجليزي. */
export function arabicError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  if (!raw) return 'حصل خطأ غير متوقع أثناء المعالجة. جرّب تاني.';
  if (/encrypt|password/i.test(raw)) return MESSAGES.password;
  if (/worker|version|Setting up fake worker|GlobalWorkerOptions/i.test(raw)) return MESSAGES.engine;
  if (/no pages|صفحات/i.test(raw) && /none|0|empty/i.test(raw)) return MESSAGES.noPages;
  if (/InvalidPDF|Failed to parse|not a PDF|Invalid PDF structure/i.test(raw)) return MESSAGES.broken;
  if (/image|bitmap|decode/i.test(raw)) return MESSAGES.image;
  if (/arabic/i.test(raw)) return raw;
  // رسائل عربية جاهزة من عندنا تمر زي ما هي.
  if (/[\u0600-\u06FF]/.test(raw)) return raw;
  return 'حصل خطأ غير متوقع أثناء المعالجة. جرّب تاني، ولو المشكلة كررت جرّب ملف أصغر أو حدّث الصفحة.';
}

/** يجهّز بايتات للتنزيل كـ Blob بشكل مقبول في TypeScript. */
export function toBlobPart(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}
