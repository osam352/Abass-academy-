/**
 * عمليات PDF الأساسية بـ pdf-lib — بلا DOM، فبتشتغل في المتصفح وفي الاختبارات.
 * كل الدمج والتقسيم والتجميع بيحصل على الجهاز.
 */

export type NamedBytes = { name: string; bytes: Uint8Array };

export function looksLikePdfBytes(bytes: Uint8Array): boolean {
  return bytes.length > 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
}

async function loadDocument(bytes: Uint8Array, name: string) {
  const { PDFDocument } = await import('pdf-lib');
  if (!looksLikePdfBytes(bytes)) {
    throw new Error(`الملف «${name}» مش PDF سليم. اختار ملف PDF تاني.`);
  }
  try {
    return await PDFDocument.load(bytes, { ignoreEncryption: false });
  } catch (error) {
    if (/encrypt/i.test(String((error as Error)?.message ?? ''))) {
      throw new Error(`الملف «${name}» محمي بكلمة مرور. شيل الحماية الأول وبعدها ارفعه هنا.`);
    }
    throw new Error(`تعذّر فتح «${name}»: ممكن يكون تالف أو مش PDF سليم.`);
  }
}

export async function mergePdfs(files: NamedBytes[]): Promise<{ bytes: Uint8Array; pages: number }> {
  if (files.length < 2) throw new Error('اختار ملفين PDF على الأقل علشان الدمج ينفع.');
  const { PDFDocument } = await import('pdf-lib');
  const out = await PDFDocument.create();
  let pages = 0;
  for (const file of files) {
    const source = await loadDocument(file.bytes, file.name);
    const copied = await out.copyPages(source, source.getPageIndices());
    copied.forEach((page) => out.addPage(page));
    pages += copied.length;
  }
  if (!pages) throw new Error('الملفات المختارة مفيهاش صفحات، فمفيش حاجة تتدمج.');
  const bytes = await out.save();
  return { bytes, pages };
}

export async function pageCountOf(bytes: Uint8Array, name = 'الملف'): Promise<number> {
  const doc = await loadDocument(bytes, name);
  return doc.getPageCount();
}

/** يستخرج صفحات محددة (أرقام تبدأ من 1) في ملف جديد. */
export async function extractPages(bytes: Uint8Array, pages: number[], name = 'الملف'): Promise<Uint8Array> {
  if (!pages.length) throw new Error('مفيش صفحات محددة.');
  const source = await loadDocument(bytes, name);
  const total = source.getPageCount();
  for (const page of pages) {
    if (page < 1 || page > total) throw new Error(`الملف فيه ${total} صفحة بس، فمفيش صفحة رقم ${page}.`);
  }
  const { PDFDocument } = await import('pdf-lib');
  const out = await PDFDocument.create();
  const copied = await out.copyPages(source, pages.map((page) => page - 1));
  copied.forEach((page) => out.addPage(page));
  return out.save();
}

/** كل صفحة في ملف PDF لوحدها. */
export async function splitEveryPage(bytes: Uint8Array, name = 'الملف'): Promise<NamedBytes[]> {
  const source = await loadDocument(bytes, name);
  const total = source.getPageCount();
  if (!total) throw new Error('الملف مفيهوش صفحات.');
  const { PDFDocument } = await import('pdf-lib');
  const files: NamedBytes[] = [];
  for (let page = 1; page <= total; page += 1) {
    const single = await PDFDocument.create();
    const [copied] = await single.copyPages(source, [page - 1]);
    single.addPage(copied);
    files.push({ name: `page-${String(page).padStart(2, '0')}.pdf`, bytes: await single.save() });
  }
  return files;
}

export type PdfImage = { kind: 'jpeg' | 'png'; bytes: Uint8Array };
export type ImagePdfOptions = { pageSize: 'a4' | 'a4-landscape' | 'fit'; margin: number };

const A4 = { width: 595.28, height: 841.89 };

export async function imagesToPdf(images: PdfImage[], options: ImagePdfOptions): Promise<Uint8Array> {
  if (!images.length) throw new Error('اختار صورة واحدة على الأقل.');
  const { PDFDocument } = await import('pdf-lib');
  const out = await PDFDocument.create();
  for (const image of images) {
    const embedded = image.kind === 'png' ? await out.embedPng(image.bytes) : await out.embedJpg(image.bytes);
    const imageWidth = embedded.width;
    const imageHeight = embedded.height;
    if (!imageWidth || !imageHeight) throw new Error('أبعاد صورة غير معروفة، جرّب صورة تانية.');
    let pageWidth = A4.width;
    let pageHeight = A4.height;
    if (options.pageSize === 'a4-landscape') {
      pageWidth = A4.height;
      pageHeight = A4.width;
    } else if (options.pageSize === 'fit') {
      pageWidth = imageWidth + options.margin * 2;
      pageHeight = imageHeight + options.margin * 2;
    }
    const page = out.addPage([pageWidth, pageHeight]);
    const availableWidth = Math.max(1, pageWidth - options.margin * 2);
    const availableHeight = Math.max(1, pageHeight - options.margin * 2);
    const ratio = Math.min(availableWidth / imageWidth, availableHeight / imageHeight);
    const drawWidth = imageWidth * ratio;
    const drawHeight = imageHeight * ratio;
    page.drawImage(embedded, {
      x: (pageWidth - drawWidth) / 2,
      y: (pageHeight - drawHeight) / 2,
      width: drawWidth,
      height: drawHeight,
    });
  }
  return out.save();
}
