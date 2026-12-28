/**
 * توليد PDF حقيقي (A4) لورقة العمل ونموذج الإجابة — من غير أي حوار طباعة في المتصفح.
 * يعمل على السيرفر بـ pdf-lib: النص العربي بيتشكّل (Arabic shaping) ويتعاد ترتيبه (bidi)
 * ويُضمّن خط Amiri داخل الملف، فالملف بيطلع من أي موبايل بضغطة واحدة.
 */
import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument, PDFFont, PDFPage, rgb, degrees, pushGraphicsState, popGraphicsState, moveTo, appendBezierCurve, closePath, clip, endPath } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import bidiFactory from 'bidi-js';
import { ArabicShaper } from 'arabic-persian-reshaper';
import { ordinal } from './markdown';
import { QUESTION_KINDS, WORKSHEET_TYPES, type Worksheet, type WorksheetQuestion } from './types';

export type WorksheetPdfVariant = 'student' | 'key';

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 42;
const CONTENT_W = PAGE_W - MARGIN * 2;
const TOP = 40;
const BOTTOM = 52;
const RIGHT = PAGE_W - MARGIN;
const LEFT = MARGIN;

const NAVY = rgb(0.059, 0.137, 0.278);
const GOLD = rgb(0.788, 0.635, 0.294);
const SLATE = rgb(0.28, 0.33, 0.41);
const MUTED = rgb(0.392, 0.455, 0.545);
const BORDER = rgb(0.796, 0.835, 0.882);
const DASH = rgb(0.58, 0.64, 0.7);
const LIGHT = rgb(0.945, 0.961, 0.976);
const AMBER_BG = rgb(1, 0.984, 0.922);
const DARK_RED = rgb(0.486, 0.176, 0.071);
const INK = rgb(0.067, 0.094, 0.153);
const WHITE = rgb(1, 1, 1);

const bidi = bidiFactory();

const CHAR_MAP: Record<string, string> = {
  '\u2190': '–',
  '\u2192': '–',
  '\u21d2': '–',
  '\u27f5': '–',
  '\u2794': '–',
  '\u2194': '–',
  '\u200b': '',
  '\u200e': '',
  '\u200f': '',
  '\t': ' ',
};

const ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;

/** تنظيف النص من رموز مش موجودة في الخط (زي الأسهم والإيموجي) قبل الرسم. */
export function sanitizeText(input: unknown): string {
  let out = '';
  for (const ch of String(input ?? '')) {
    const mapped = CHAR_MAP[ch];
    if (mapped !== undefined) {
      out += mapped;
      continue;
    }
    const code = ch.codePointAt(0) ?? 0;
    if ((code >= 0x1f000 && code <= 0x1faff) || (code >= 0x2600 && code <= 0x27bf) || code === 0xfe0f || code === 0xfeff) continue;
    out += code < 0x20 ? ' ' : ch;
  }
  return out.replace(/\s+/g, ' ').trim();
}

/** ترتيب النص للعرض الكامل (تشخيص/اختبار): سلسلة واحدة بالترتيب البصري. */
export function toVisual(input: string): string {
  const clean = sanitizeText(input);
  if (!clean) return '';
  const rtl = ARABIC_RE.test(clean);
  const shaped = rtl ? ArabicShaper.convertArabic(clean) : clean;
  const levels = bidi.getEmbeddingLevels(shaped, rtl ? 'rtl' : 'ltr');
  return bidi.getReorderedString(shaped, levels);
}

export type TextRun = { text: string; rtl: boolean };

/** خوارزمية إعادة الترتيب (UBA مبسطة): بترتّب الحروف بصريًا من الشمال لليمين. */
function reorderChars(chars: string[], levels: number[]): { c: string; l: number }[] {
  const items = chars.map((c, i) => ({ c, l: levels[i] ?? 0 }));
  const odd = levels.filter((l) => l % 2 === 1);
  if (odd.length === 0) return items;
  const max = Math.max(...levels);
  const minOdd = Math.min(...odd);
  for (let level = max; level >= minOdd; level -= 1) {
    let i = 0;
    while (i < items.length) {
      if (items[i].l >= level) {
        let j = i;
        while (j + 1 < items.length && items[j + 1].l >= level) j += 1;
        const slice = items.slice(i, j + 1).reverse();
        items.splice(i, slice.length, ...slice);
        i = j + 1;
      } else {
        i += 1;
      }
    }
  }
  return items;
}

/**
 * يقسّم النص إلى مقاطع بصرية جاهزة للرسم: كل مقطع يُرسم من الشمال لليمين،
 * والمقاطع العربية تُعاد لترتيبها المنطقي لأن محرك الخطوط يعكسها بنفسه.
 */
export function layoutRuns(input: string): TextRun[] {
  const clean = sanitizeText(input);
  if (!clean) return [];
  const hasArabic = ARABIC_RE.test(clean);
  const shaped = hasArabic ? ArabicShaper.convertArabic(clean) : clean;
  const levels = bidi.getEmbeddingLevels(shaped, hasArabic ? 'rtl' : 'ltr');
  const chars = Array.from(shaped);
  const rawLevels = Array.from(levels.levels as unknown as number[]);
  if (rawLevels.length !== chars.length) return [{ text: shaped, rtl: hasArabic }];

  const ordered = reorderChars(chars, rawLevels);
  const runs: TextRun[] = [];
  let current: { c: string; l: number }[] = [];
  const flush = () => {
    if (current.length === 0) return;
    const isRtl = current[0].l % 2 === 1;
    const visual = current.map((item) => item.c).join('');
    // المقطع العربي يُعاد لمنطقه الأصلي: محرك الخطوط هيعكسه عند الرسم
    runs.push({ text: isRtl ? Array.from(visual).reverse().join('') : visual, rtl: isRtl });
    current = [];
  };
  for (const item of ordered) {
    if (current.length > 0 && current[0].l % 2 !== item.l % 2) flush();
    current.push(item);
  }
  flush();
  return runs;
}

const marksLabel = (value: number) => {
  const rounded = Math.round(value * 2) / 2;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
};

function answerLinesFor(question: WorksheetQuestion, worksheet: Worksheet): number {
  const mode = worksheet.settings.answerSpace;
  if (mode === 'none') return 0;
  if (mode === 'line') return 1;
  if (mode === 'lines') return 2;
  if (mode === 'box') return 0;
  if (question.answerLines > 0) return question.answerLines;
  if (question.kind === 'essay' || question.kind === 'application') return 5;
  if (question.kind === 'explain' || question.kind === 'correct' || question.kind === 'short_answer') return 2;
  return 0;
}

type Fonts = { regular: PDFFont; bold: PDFFont };

const fontFile = (name: string) => path.join(process.cwd(), 'public', 'fonts', name);

async function loadFonts(doc: PDFDocument): Promise<Fonts> {
  doc.registerFontkit(fontkit);
  const [regular, bold] = await Promise.all([
    doc.embedFont(fs.readFileSync(fontFile('NotoNaskhArabic-Regular.ttf')), { subset: false }),
    doc.embedFont(fs.readFileSync(fontFile('NotoNaskhArabic-Bold.ttf')), { subset: false }),
  ]);
  return { regular, bold };
}

type Ctx = {
  doc: PDFDocument;
  fonts: Fonts;
  page: PDFPage;
  y: number;
  ws: Worksheet;
  variant: WorksheetPdfVariant;
  title: string;
};

const width = (text: string, font: PDFFont, size: number) => (text ? font.widthOfTextAtSize(text, size) : 0);

const runsWidth = (runs: TextRun[], font: PDFFont, size: number) =>
  runs.reduce((sum, run) => sum + width(run.text, font, size), 0);

/** يرسم نصًا (عربي/لاتيني مختلط) بمحاذاة يمين/وسط/شمال، مقطعًا مقطعًا. */
function line(
  ctx: Ctx,
  text: string,
  opts: { x?: number; y?: number; size?: number; font?: PDFFont; color?: any; align?: 'right' | 'center' | 'left' },
) {
  const runs = layoutRuns(text);
  if (runs.length === 0) return;
  const size = opts.size ?? 11;
  const font = opts.font ?? ctx.fonts.regular;
  const total = runsWidth(runs, font, size);
  const align = opts.align ?? 'right';
  const anchor = opts.x ?? RIGHT;
  let cursor = align === 'right' ? anchor - total : align === 'center' ? anchor - total / 2 : anchor;
  const y = opts.y ?? ctx.y;
  for (const run of runs) {
    ctx.page.drawText(run.text, { x: cursor, y, size, font, color: opts.color ?? INK });
    cursor += width(run.text, font, size);
  }
}

/** يقسّم نصًا لأسطر بحسب العرض المتاح. */
function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const clean = sanitizeText(text);
  if (!clean) return [];
  // هامش أمان بسيط: عرض القياس بيقل شعرة عن عرض الرسم الفعلي مع الخطوط العربية
  const limit = maxWidth - 8;
  const words = clean.split(' ').filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (runsWidth(layoutRuns(candidate), font, size) <= limit || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawRule(ctx: Ctx, y: number, color = NAVY, thickness = 2.5) {
  ctx.page.drawLine({ start: { x: LEFT, y }, end: { x: RIGHT, y }, thickness, color });
}

function drawBox(ctx: Ctx, x: number, y: number, w: number, h: number, opts: { fill?: any; border?: any; borderWidth?: number }) {
  ctx.page.drawRectangle({ x, y, width: w, height: h, color: opts.fill, borderColor: opts.border, borderWidth: opts.borderWidth ?? 1 });
}

function ensureSpace(ctx: Ctx, needed: number) {
  if (ctx.y - needed >= BOTTOM) return;
  ctx.page = ctx.doc.addPage([PAGE_W, PAGE_H]);
  // ترويسة مختصرة للصفحات التالية
  ctx.y = PAGE_H - TOP - 16;
  line(ctx, `ABASS ACADEMY — ${ctx.title}`, { size: 11, font: ctx.fonts.bold, color: NAVY });
  drawRule(ctx, ctx.y - 8, GOLD, 1.2);
  ctx.y -= 26;
}

function drawCircularImage(page: PDFPage, image: any, cx: number, cy: number, r: number) {
  const k = 0.5523 * r;
  page.pushOperators(
    pushGraphicsState(),
    moveTo(cx + r, cy),
    appendBezierCurve(cx + r, cy + k, cx + k, cy + r, cx, cy + r),
    appendBezierCurve(cx - k, cy + r, cx - r, cy + k, cx - r, cy),
    appendBezierCurve(cx - r, cy - k, cx - k, cy - r, cx, cy - r),
    appendBezierCurve(cx + k, cy - r, cx + r, cy - k, cx + r, cy),
    closePath(),
    clip(),
    endPath(),
  );
  page.drawImage(image, { x: cx - r, y: cy - r, width: r * 2, height: r * 2 });
  page.pushOperators(popGraphicsState());
  page.drawCircle({ x: cx, y: cy, size: r, borderColor: GOLD, borderWidth: 1.5 });
}

function drawFirstPageHeader(ctx: Ctx, logo: any) {
  const logoSize = 50;
  const logoX = RIGHT - logoSize;
  const logoY = PAGE_H - TOP - logoSize;
  const cx = logoX + logoSize / 2;
  const cy = logoY + logoSize / 2;
  if (logo) {
    drawCircularImage(ctx.page, logo, cx, cy, logoSize / 2);
  } else {
    ctx.page.drawCircle({ x: cx, y: cy, size: logoSize / 2, borderColor: GOLD, borderWidth: 1.5 });
  }

  ctx.y = PAGE_H - TOP - 17;
  line(ctx, 'ABASS ACADEMY', { x: logoX - 10, size: 15, font: ctx.fonts.bold, color: NAVY });
  ctx.y -= 17;
  line(ctx, ctx.ws.meta.teacherName, { x: logoX - 10, size: 11, color: SLATE });

  const badgeText = ctx.variant === 'key' ? 'نموذج الإجابة — للمعلم' : WORKSHEET_TYPES[ctx.ws.settings.type];
  const badgeSize = 11.5;
  const badgeRuns = layoutRuns(badgeText);
  const badgeW = runsWidth(badgeRuns, ctx.fonts.bold, badgeSize) + 22;
  const badgeH = 25;
  const badgeY = PAGE_H - TOP - 36;
  drawBox(ctx, LEFT, badgeY, badgeW, badgeH, { border: GOLD, borderWidth: 1.3 });
  let badgeCursor = LEFT + (badgeW - runsWidth(badgeRuns, ctx.fonts.bold, badgeSize)) / 2;
  for (const run of badgeRuns) {
    ctx.page.drawText(run.text, { x: badgeCursor, y: badgeY + 8, size: badgeSize, font: ctx.fonts.bold, color: NAVY });
    badgeCursor += width(run.text, ctx.fonts.bold, badgeSize);
  }

  drawRule(ctx, PAGE_H - TOP - logoSize - 12, NAVY, 2.5);
  ctx.y = PAGE_H - TOP - logoSize - 34;
}

function drawTitle(ctx: Ctx) {
  const size = 21;
  const lines = wrapText(ctx.title, ctx.fonts.bold, size, CONTENT_W);
  ensureSpace(ctx, lines.length * 29 + 10);
  for (const text of lines) {
    line(ctx, text, { x: PAGE_W / 2, y: ctx.y, size, font: ctx.fonts.bold, color: NAVY, align: 'center' });
    ctx.y -= 28;
  }
  ctx.y -= 5;
}

function drawMeta(ctx: Ctx) {
  const { meta, settings } = ctx.ws;
  const firstRow = [`الصف: ${meta.grade}`, `المادة: ${meta.subject} — ${meta.branch}`].join('   •   ');
  const secondRow = [
    `الدرس: ${meta.lesson || '—'}`,
    `الزمن: ${settings.minutes} دقيقة`,
    `الدرجة: ${marksLabel(ctx.ws.questions.reduce((sum, q) => sum + q.marks, 0))}`,
  ].join('   •   ');
  const size = 12;
  const lines = [
    ...wrapText(firstRow, ctx.fonts.regular, size, CONTENT_W - 18),
    ...wrapText(secondRow, ctx.fonts.regular, size, CONTENT_W - 18),
  ];
  const boxH = lines.length * 18 + 14;
  ensureSpace(ctx, boxH + 14);
  drawBox(ctx, LEFT, ctx.y - boxH + 12, CONTENT_W, boxH, { fill: LIGHT });
  let y = ctx.y + 1;
  for (const textLine of lines) {
    line(ctx, textLine, { y, size, color: INK });
    y -= 18;
  }
  ctx.y -= boxH + 5;
}

function drawStudentRow(ctx: Ctx) {
  const size = 12;
  ctx.y -= 18;
  line(ctx, 'اسم الطالب: ............................................   الفصل: ................   التاريخ: ....... / ....... / ..............', {
    size,
    font: ctx.fonts.bold,
    color: SLATE,
  });
  ctx.y -= 14;
}

function drawKeyNote(ctx: Ctx) {
  const size = 12;
  const text = 'هذا الملف نموذج إجابة للمعلم فقط — لا يُسلَّم للطالب.';
  const boxH = 28;
  ctx.y -= 18;
  drawBox(ctx, LEFT, ctx.y - 8, CONTENT_W, boxH, { fill: AMBER_BG, border: GOLD, borderWidth: 1 });
  line(ctx, text, { x: PAGE_W / 2, y: ctx.y + 2, size, font: ctx.fonts.bold, color: DARK_RED, align: 'center' });
  ctx.y -= boxH + 2;
}

function drawQuestion(ctx: Ctx, question: WorksheetQuestion, index: number) {
  const isKey = ctx.variant === 'key';
  const promptSize = 14;
  const promptLines = wrapText(question.prompt, ctx.fonts.regular, promptSize, CONTENT_W);
  const promptHeight = promptLines.length * 22;

  const optionLines = question.options.map((option) => wrapText(option, ctx.fonts.regular, 13, (CONTENT_W - 22) / 2 - 30));
  const optionRows = Math.ceil(optionLines.length / 2);
  const optionsHeight = optionRows > 0 ? optionRows * 21 + 13 : 0;

  const lines = isKey ? 0 : answerLinesFor(question, ctx.ws);
  const useBox = !isKey && ctx.ws.settings.answerSpace === 'box';
  const answerHeight = lines * 25 + (useBox ? 82 : 0);

  const keyRuns: { text: string; bold?: boolean; color?: any }[] = [];
  if (isKey) {
    keyRuns.push({ text: 'الإجابة: ', bold: true, color: DARK_RED }, { text: question.answer });
    if (question.accepted.length > 0 && question.kind !== 'mcq' && question.kind !== 'true_false') {
      keyRuns.push({ text: ' — صيغ مقبولة: ', bold: true, color: DARK_RED }, { text: question.accepted.join(' / ') });
    }
    if (question.explanation) keyRuns.push({ text: ' — التفسير: ', bold: true, color: DARK_RED }, { text: question.explanation });
  }
  const keyText = keyRuns.map((run) => run.text).join('');
  const keyLines = isKey ? wrapText(keyText, ctx.fonts.regular, 12, CONTENT_W - 22) : [];
  const keyHeight = isKey ? keyLines.length * 18 + 16 : 0;

  const blockHeight = 26 + promptHeight + optionsHeight + answerHeight + keyHeight + 16;
  ensureSpace(ctx, Math.min(blockHeight, 320));

  // رأس السؤال: رقم الوردينال في مربع كحلي يمينًا، النوع بجواره، والدرجة يسارًا
  const numLabel = ordinal(index);
  const numSize = 11;
  const numRuns = layoutRuns(numLabel);
  const numW = runsWidth(numRuns, ctx.fonts.bold, numSize) + 16;
  const headY = ctx.y - 18;
  drawBox(ctx, RIGHT - numW, headY, numW, 21, { fill: NAVY });
  let numCursor = RIGHT - numW + 7;
  for (const run of numRuns) {
    ctx.page.drawText(run.text, { x: numCursor, y: headY + 5, size: numSize, font: ctx.fonts.bold, color: WHITE });
    numCursor += width(run.text, ctx.fonts.bold, numSize);
  }
  line(ctx, QUESTION_KINDS[question.kind] ?? 'سؤال', { x: RIGHT - numW - 8, size: 12, font: ctx.fonts.bold, color: MUTED, y: headY + 5 });

  const marksText = `${marksLabel(question.marks)} درجة`;
  const marksSize = 10.5;
  const marksRuns = layoutRuns(marksText);
  const marksW = runsWidth(marksRuns, ctx.fonts.bold, marksSize) + 16;
  drawBox(ctx, LEFT, headY, marksW, 21, { border: BORDER, borderWidth: 1 });
  let marksCursor = LEFT + 7;
  for (const run of marksRuns) {
    ctx.page.drawText(run.text, { x: marksCursor, y: headY + 5, size: marksSize, font: ctx.fonts.bold, color: NAVY });
    marksCursor += width(run.text, ctx.fonts.bold, marksSize);
  }
  ctx.y = headY - 12;

  // نص السؤال
  for (const text of promptLines) {
    line(ctx, text, { y: ctx.y, size: promptSize, color: INK });
    ctx.y -= 22;
  }

  // الاختيارات في عمودين (العمود الأول يمين)
  if (question.options.length > 0) {
    ctx.y -= 2;
    const colWidth = (CONTENT_W - 22) / 2;
    const rows = Math.ceil(question.options.length / 2);
    let rowY = ctx.y;
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < 2; col += 1) {
        const optionIndex = row * 2 + col;
        if (optionIndex >= question.options.length) break;
        const colRight = col === 0 ? RIGHT : RIGHT - colWidth - 20;
        const circleX = colRight - 9;
        const circleY = rowY - 6;
        ctx.page.drawCircle({ x: circleX, y: circleY, size: 8.5, borderColor: NAVY, borderWidth: 1.2 });
        const letter = ['أ', 'ب', 'ج', 'د', 'هـ'][optionIndex] ?? String(optionIndex + 1);
        const letterRuns = layoutRuns(letter);
        const letterW = runsWidth(letterRuns, ctx.fonts.bold, 9.5);
        let letterCursor = circleX - letterW / 2;
        for (const run of letterRuns) {
          ctx.page.drawText(run.text, { x: letterCursor, y: circleY - 3.5, size: 9.5, font: ctx.fonts.bold, color: NAVY });
          letterCursor += width(run.text, ctx.fonts.bold, 9.5);
        }
        let textY = rowY;
        for (const text of optionLines[optionIndex]) {
          line(ctx, text, { x: colRight - 22, y: textY, size: 13, color: INK });
          textY -= 18;
        }
      }
      rowY -= 21;
    }
    ctx.y = rowY - 18;
  }

  // مساحة الإجابة
  for (let i = 0; i < lines; i += 1) {
    ctx.y -= 17;
    ctx.page.drawLine({ start: { x: LEFT, y: ctx.y }, end: { x: RIGHT, y: ctx.y }, thickness: 0.8, color: DASH, dashArray: [3, 3] });
    ctx.y -= 8;
  }
  if (useBox) {
    ctx.y -= 8;
    drawBox(ctx, LEFT, ctx.y - 74, CONTENT_W, 74, { border: DASH, borderWidth: 0.8 });
    ctx.y -= 82;
  }

  // صندوق الإجابة في نموذج المعلم
  if (isKey && keyLines.length > 0) {
    ctx.y -= 6;
    const boxH = keyHeight;
    drawBox(ctx, LEFT, ctx.y - boxH + 14, CONTENT_W, boxH, { fill: AMBER_BG, border: GOLD, borderWidth: 0.8 });
    let textY = ctx.y + 2;
    for (const text of keyLines) {
      line(ctx, text, { x: RIGHT - 9, y: textY, size: 12, color: INK });
      textY -= 18;
    }
    ctx.y -= boxH;
  }

  ctx.y -= 14;
}

function drawMarksTable(ctx: Ctx) {
  const questions = ctx.ws.questions;
  const total = questions.reduce((sum, question) => sum + question.marks, 0);
  const rowH = 21;
  const headerH = 23;
  const tableH = headerH + rowH * (questions.length + 1) + 8;
  ensureSpace(ctx, tableH);

  const colMarks = 84;
  const colKind = 190;
  const colQuestion = CONTENT_W - colMarks - colKind;
  const cols = [colQuestion, colKind, colMarks];
  const headers = ['السؤال', 'النوع', 'الدرجة'];

  let y = ctx.y - headerH;
  let x = RIGHT;
  for (let i = 0; i < cols.length; i += 1) {
    const w = cols[i];
    drawBox(ctx, x - w, y, w, headerH, { fill: LIGHT, border: SLATE, borderWidth: 0.8 });
    line(ctx, headers[i], { x: x - w / 2, y: y + 7, size: 11.5, font: ctx.fonts.bold, color: NAVY, align: 'center' });
    x -= w;
  }
  y -= rowH;

  questions.forEach((question, index) => {
    const cells = [ordinal(index), QUESTION_KINDS[question.kind] ?? 'سؤال', marksLabel(question.marks)];
    let cx = RIGHT;
    for (let i = 0; i < cols.length; i += 1) {
      const w = cols[i];
      drawBox(ctx, cx - w, y, w, rowH, { border: SLATE, borderWidth: 0.8 });
      line(ctx, cells[i], { x: cx - w / 2, y: y + 6, size: 11, color: INK, align: 'center' });
      cx -= w;
    }
    y -= rowH;
  });

  const totalCells = ['المجموع', '', marksLabel(total)];
  let cx = RIGHT;
  for (let i = 0; i < cols.length; i += 1) {
    const w = cols[i];
    drawBox(ctx, cx - w, y, w, rowH, { border: SLATE, borderWidth: 0.8 });
    line(ctx, totalCells[i], { x: cx - w / 2, y: y + 6, size: 11.5, font: ctx.fonts.bold, color: NAVY, align: 'center' });
    cx -= w;
  }
  ctx.y = y - 14;
}

function drawClosing(ctx: Ctx) {
  ensureSpace(ctx, 40);
  line(ctx, ctx.variant === 'key' ? 'نهاية نموذج الإجابة' : 'انتهت الورقة — بالتوفيق والنجاح', {
    x: PAGE_W / 2,
    y: ctx.y - 14,
    size: 13,
    font: ctx.fonts.bold,
    color: NAVY,
    align: 'center',
  });
  ctx.y -= 26;
}

export const COPYRIGHT_LINE = '© عباس أكاديمي — ممنوع إعادة النشر';

/** الخط الفاصل فوق الفوتر — يُرسم قبل العلامة المائية حتى تبقى تحته. */
function drawFooterRule(ctx: Ctx) {
  ctx.doc.getPages().forEach((page) => {
    page.drawLine({ start: { x: LEFT, y: 46 }, end: { x: RIGHT, y: 46 }, thickness: 0.6, color: BORDER });
  });
}

function drawFooters(ctx: Ctx) {
  const { meta, settings } = ctx.ws;
  const pages = ctx.doc.getPages();
  pages.forEach((page, index) => {
    const footerCtx = { ...ctx, page };
    // سطرين بس: الصف والدرس على الشمال ورقم الصفحة على اليمين، وتحتهما اسم الأكاديمية وحقوق النشر.
    // قبل كده كان رقم الصفحة في النص فكان بيتلاقى مع سطر الصف والدرس.
    line(footerCtx, `${meta.grade} — ${meta.subject} — ${meta.lesson || meta.branch}`, { x: LEFT, y: 34, size: 8.5, color: SLATE, align: 'left' });
    line(footerCtx, `صفحة ${index + 1} من ${pages.length} — ${WORKSHEET_TYPES[settings.type]}`, { y: 34, size: 8.5, color: MUTED });
    line(footerCtx, `ABASS ACADEMY — ${meta.teacherName}`, { y: 21, size: 8.5, color: SLATE });
    line(footerCtx, COPYRIGHT_LINE, { x: LEFT, y: 21, size: 8.5, color: SLATE, align: 'left' });
  });
}

/** علامة مائية قطرية خفيفة على كل صفحة باسم صاحب النسخة. */
function drawWatermark(doc: PDFDocument, fonts: Fonts, label: string) {
  const text = sanitizeText(label || 'عباس أكاديمي').replace(/\s+/g, ' ').trim().slice(0, 48) || 'عباس أكاديمي';
  const size = 46;
  const runs = layoutRuns(text);
  if (!runs.length) return;
  const totalW = runsWidth(runs, fonts.bold, size);
  doc.getPages().forEach((page) => {
    let cursor = (PAGE_W - totalW) / 2;
    const y = PAGE_H / 2 - 40;
    for (const run of runs) {
      page.drawText(run.text, {
        x: cursor,
        y,
        size,
        font: fonts.bold,
        color: NAVY,
        opacity: 0.07,
        rotate: degrees(45),
      });
      cursor += width(run.text, fonts.bold, size);
    }
  });
}

/** يبني ملف PDF كامل للورقة (نسخة الطالب أو نموذج الإجابة) ويرجّع البايتات. */
export type WorksheetPdfOptions = {
  /** اسم صاحب النسخة اللي يظهر في العلامة المائية (اسم الطالب أو المعلم). */
  watermark?: string;
};

export async function renderWorksheetPdf(
  worksheet: Worksheet,
  variant: WorksheetPdfVariant = 'student',
  options: WorksheetPdfOptions = {}
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(sanitizeText(worksheet.meta.title || `${WORKSHEET_TYPES[worksheet.settings.type]} — ${worksheet.meta.lesson || worksheet.meta.branch}`));
  doc.setAuthor(sanitizeText(worksheet.meta.teacherName || 'ABASS ACADEMY'));
  doc.setCreator('ABASS ACADEMY — ورقتي جاهزة');
  doc.setProducer('ABASS ACADEMY');
  doc.setLanguage('ar');

  const fonts = await loadFonts(doc);

  let logo: any = null;
  for (const [file, embed] of [
    ['brand-logo.png', doc.embedPng.bind(doc)],
    ['brand-logo.jpg', doc.embedJpg.bind(doc)],
  ] as const) {
    try {
      logo = await embed(fs.readFileSync(path.join(process.cwd(), 'public', file)));
      break;
    } catch {
      logo = null;
    }
  }

  const title = worksheet.meta.title || `${WORKSHEET_TYPES[worksheet.settings.type]} — ${worksheet.meta.lesson || worksheet.meta.branch}`;
  const page = doc.addPage([PAGE_W, PAGE_H]);
  const ctx: Ctx = { doc, fonts, page, y: PAGE_H - TOP, ws: worksheet, variant, title };

  drawFirstPageHeader(ctx, logo);
  drawTitle(ctx);
  drawMeta(ctx);
  if (variant === 'key') drawKeyNote(ctx);
  else drawStudentRow(ctx);

  worksheet.questions.forEach((question, index) => drawQuestion(ctx, question, index));

  if (variant === 'key') drawMarksTable(ctx);
  drawClosing(ctx);
  drawFooterRule(ctx);
  drawWatermark(doc, fonts, options.watermark || worksheet.meta.teacherName || 'عباس أكاديمي');
  drawFooters(ctx);

  return doc.save();
}
