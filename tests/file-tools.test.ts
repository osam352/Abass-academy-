import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import {
  arabicError,
  changeCase,
  dropEmptyLines,
  formatBytes,
  parsePageRanges,
  safeBaseName,
  textStats,
  tidySpaces,
  toBlobPart,
} from '../src/lib/file-tools/common';
import { buildLines } from '../src/app/admin/file-tools/pdf-engine';
import { extractPages, imagesToPdf, looksLikePdfBytes, mergePdfs, pageCountOf, splitEveryPage } from '../src/lib/file-tools/pdf';

async function makePdf(pageCount: number, label: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let index = 0; index < pageCount; index += 1) {
    const page = doc.addPage([300, 400]);
    page.drawText(`${label} ${index + 1}`, { x: 30, y: 350, size: 18 });
  }
  return doc.save();
}

async function pageLabels(bytes: Uint8Array): Promise<string[]> {
  const doc = await PDFDocument.load(bytes);
  return doc.getPages().map((page) => `${page.getWidth()}x${page.getHeight()}`);
}

describe('أدوات نصية', () => {
  it('يحسب الكلمات والحروف والسطور', () => {
    const stats = textStats('مرحبا يا عالم\nسطر تاني');
    expect(stats.words).toBe(5);
    expect(stats.lines).toBe(2);
    expect(stats.charsNoSpaces).toBe(18);
    expect(stats.paragraphs).toBe(1);
  });

  it('يشيل المسافات الزائدة', () => {
    expect(tidySpaces('  نص   فيه    مسافات  \n\n\nسطر  ')).toBe('نص فيه مسافات\n\nسطر');
  });

  it('يحذف السطور الفاضية', () => {
    expect(dropEmptyLines('أ\n\nب\n  \nج')).toBe('أ\nب\nج');
  });

  it('يحوّل حالة الحروف', () => {
    expect(changeCase('hello world', 'upper')).toBe('HELLO WORLD');
    expect(changeCase('HELLO', 'lower')).toBe('hello');
    expect(changeCase('hello world', 'title')).toBe('Hello World');
  });

  it('يقرأ نطاقات الصفحات ويرفض الخطأ برسالة عربية', () => {
    expect(parsePageRanges('1-3,5', 10)).toEqual([1, 2, 3, 5]);
    expect(parsePageRanges('4', 10)).toEqual([4]);
    expect(parsePageRanges('2,2,3', 10)).toEqual([2, 3]);
    expect(() => parsePageRanges('', 10)).toThrow(/اكتب أرقام الصفحات/);
    expect(() => parsePageRanges('9-12', 10)).toThrow(/فيه 10 صفحة/);
    expect(() => parsePageRanges('abc', 10)).toThrow(/صيغة النطاق/);
  });

  it('رسائل الخطأ عربية', () => {
    expect(arabicError(new Error('PDF is encrypted'))).toMatch(/كلمة مرور/);
    expect(arabicError(new Error('InvalidPDF structure'))).toMatch(/تالف/);
    expect(arabicError(new Error('boom'))).toMatch(/[\u0600-\u06FF]/);
    expect(arabicError(new Error('boom'))).not.toMatch(/boom/);
  });

  it('تنسيق الأحجام وأسماء الملفات', () => {
    expect(formatBytes(0)).toBe('0 بايت');
    expect(formatBytes(2048)).toBe('2 كيلوبايت');
    expect(safeBaseName('ورقة/عمل.pdf')).toBe('ورقة عمل');
  });

  it('يحوّل بايتات لـ ArrayBuffer بنفس المحتوى', () => {
    const bytes = new Uint8Array([1, 2, 3]);
    expect(Array.from(new Uint8Array(toBlobPart(bytes)))).toEqual([1, 2, 3]);
  });
});

describe('بناء سطور النص من عناصر pdfjs', () => {
  it('يرتّب العربي من اليمين للإنجليزي', () => {
    const items = [
      { str: 'السلام', transform: [1, 0, 0, 1, 300, 700], width: 40 },
      { str: 'عليكم', transform: [1, 0, 0, 1, 250, 700], width: 40 },
    ];
    expect(buildLines(items)).toEqual(['السلام عليكم']);
  });

  it('يرتّب اللاتيني من الشمال لليمين', () => {
    const items = [
      { str: 'Hello', transform: [1, 0, 0, 1, 10, 700], width: 30 },
      { str: 'World', transform: [1, 0, 0, 1, 60, 700], width: 30 },
    ];
    expect(buildLines(items)).toEqual(['Hello World']);
  });

  it('يفصل السطور حسب الإحداثي الرأسي', () => {
    const items = [
      { str: 'سطر أول', transform: [1, 0, 0, 1, 100, 700], width: 40 },
      { str: 'سطر تاني', transform: [1, 0, 0, 1, 100, 680], width: 40 },
    ];
    expect(buildLines(items)).toEqual(['سطر أول', 'سطر تاني']);
  });
});

describe('عمليات PDF على ملفات حقيقية', () => {
  it('يدمج ملفين ويحفظ ترتيب الصفحات', async () => {
    const first = await makePdf(2, 'A');
    const second = await makePdf(3, 'B');
    const merged = await mergePdfs([
      { name: 'a.pdf', bytes: first },
      { name: 'b.pdf', bytes: second },
    ]);
    expect(merged.pages).toBe(5);
    expect(looksLikePdfBytes(merged.bytes)).toBe(true);
    expect(await pageCountOf(merged.bytes)).toBe(5);
    expect((await pageLabels(merged.bytes)).length).toBe(5);
  });

  it('يرفض الدمج بأقل من ملفين', async () => {
    await expect(mergePdfs([{ name: 'a.pdf', bytes: await makePdf(1, 'A') }])).rejects.toThrow(/ملفين/);
  });

  it('يستخرج نطاق صفحات', async () => {
    const source = await makePdf(6, 'C');
    const out = await extractPages(source, [2, 4, 5], 'c.pdf');
    expect(await pageCountOf(out)).toBe(3);
    await expect(extractPages(source, [9], 'c.pdf')).rejects.toThrow(/فيه 6 صفحة/);
  });

  it('يقسم كل صفحة في ملف لوحدها', async () => {
    const source = await makePdf(3, 'D');
    const files = await splitEveryPage(source, 'd.pdf');
    expect(files.map((file) => file.name)).toEqual(['page-01.pdf', 'page-02.pdf', 'page-03.pdf']);
    for (const file of files) {
      expect(looksLikePdfBytes(file.bytes)).toBe(true);
      expect(await pageCountOf(file.bytes)).toBe(1);
    }
  });

  it('يبني PDF من صورة PNG', async () => {
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mNk+M9Qz0AEYBxVSF+FAP5FDvcfRYWgAAAAAElFTkSuQmCC',
      'base64',
    );
    const bytes = await imagesToPdf([{ kind: 'png', bytes: new Uint8Array(png) }], { pageSize: 'a4', margin: 18 });
    expect(looksLikePdfBytes(bytes)).toBe(true);
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
    expect(Math.round(doc.getPage(0).getWidth())).toBe(595);
  });

  it('يرفض ملف مش PDF برسالة عربية', async () => {
    await expect(pageCountOf(new Uint8Array([1, 2, 3, 4, 5]), 'x.txt')).rejects.toThrow(/مش PDF سليم/);
  });
});
