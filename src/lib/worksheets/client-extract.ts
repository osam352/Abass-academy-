'use client';

/**
 * استخراج محتوى المصدر في المتصفح:
 * - الصور: تُصغَّر وتُرسل للنموذج البصري.
 * - PDF: يُقرأ النص منه، وإذا كان ممسوحًا ضوئيًا أو نصه تالف تُرسم صفحاته صورًا.
 * - DOCX: يُقرأ نص document.xml مباشرة.
 * لا يُرسل أي ملف خام إلى السيرفر؛ فقط نص وصور مضغوطة.
 */

export type ExtractedImage = { mime: string; dataUrl: string; name: string };
export type ExtractedSource = {
  text: string;
  images: ExtractedImage[];
  files: string[];
  pages: number;
  notes: string[];
};

const MAX_IMAGES = 6;
const MAX_IMAGE_EDGE = 1500;
const IMAGE_QUALITY = 0.82;
const MAX_TOTAL_IMAGE_CHARS = 3_300_000;

const PRESENTATION_FORMS = /[\uFB50-\uFDFF\uFE70-\uFEFF]/g;

export function normalizeExtractedText(raw: string): string {
  return raw
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\u061c]/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/** نص عربي مقروء أم مجرد بقايا خطوط (حروف العرض أو رموز)؟ */
export function looksReadable(text: string): boolean {
  const sample = text.replace(/\s/g, '');
  if (sample.length < 40) return false;
  const presentation = (text.match(PRESENTATION_FORMS) ?? []).length;
  if (presentation > sample.length * 0.05) return false;
  const arabic = (text.match(/[\u0600-\u06FF]/g) ?? []).length;
  return arabic / sample.length > 0.25;
}

async function fileToImageDataUrl(file: File): Promise<ExtractedImage | null> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return null;
  const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return { mime: 'image/jpeg', dataUrl: canvas.toDataURL('image/jpeg', IMAGE_QUALITY), name: file.name };
}

async function pdfToSource(file: File): Promise<ExtractedSource> {
  const pdfjs: any = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  const buffer = new Uint8Array(await file.arrayBuffer());
  const document_ = await pdfjs.getDocument({ data: buffer, isEvalSupported: false }).promise;
  const pages = Math.min(document_.numPages, 40);
  let text = '';
  for (let pageNumber = 1; pageNumber <= pages; pageNumber += 1) {
    const page = await document_.getPage(pageNumber);
    const content = await page.getTextContent();
    const pageText = content.items.map((item: any) => (typeof item?.str === 'string' ? item.str : '')).join(' ');
    text += `\n${pageText}`;
  }
  const normalized = normalizeExtractedText(text);
  if (looksReadable(normalized)) {
    return { text: normalized, images: [], files: [file.name], pages: document_.numPages, notes: [] };
  }
  // نص غير مقروء (صفحات ممسوحة) → ارسم الصفحات صورًا للنموذج البصري.
  const images: ExtractedImage[] = [];
  let totalChars = 0;
  const renderPages = Math.min(document_.numPages, MAX_IMAGES);
  for (let pageNumber = 1; pageNumber <= renderPages; pageNumber += 1) {
    const page = await document_.getPage(pageNumber);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(2.2, MAX_IMAGE_EDGE / base.width);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const context = canvas.getContext('2d');
    if (!context) continue;
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: context, viewport, canvas }).promise.catch(() => null);
    const dataUrl = canvas.toDataURL('image/jpeg', IMAGE_QUALITY);
    if (totalChars + dataUrl.length > MAX_TOTAL_IMAGE_CHARS) break;
    totalChars += dataUrl.length;
    images.push({ mime: 'image/jpeg', dataUrl, name: `${file.name} — صفحة ${pageNumber}` });
  }
  const notes = images.length
    ? [`ملف ${file.name} صفحاته صور ممسوحة، فقُرئت ${images.length} صفحة منه بالقراءة البصرية.`]
    : [`تعذر قراءة نص ${file.name}. ارفع صفحاته صورًا واضحة.`];
  return { text: '', images, files: [file.name], pages: document_.numPages, notes };
}

async function docxToText(file: File): Promise<string> {
  const { unzipSync, strFromU8 } = await import('fflate');
  const zip = unzipSync(new Uint8Array(await file.arrayBuffer()));
  const entry = zip['word/document.xml'];
  if (!entry) throw new Error('ملف Word غير صالح');
  const xml = strFromU8(entry);
  return normalizeExtractedText(
    xml
      .replace(/<w:tab[^>]*\/>/g, ' ')
      .replace(/<\/w:p>/g, '\n')
      .replace(/<w:br[^>]*\/>/g, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
  );
}

export async function extractFromFiles(files: File[], onProgress?: (message: string) => void): Promise<ExtractedSource> {
  const result: ExtractedSource = { text: '', images: [], files: [], pages: 0, notes: [] };
  for (const file of files) {
    onProgress?.(`جاري قراءة ${file.name}…`);
    const name = file.name.toLowerCase();
    try {
      if (file.type.startsWith('image/')) {
        if (result.images.length >= MAX_IMAGES) { result.notes.push(`تم تجاهل ${file.name}: الحد ${MAX_IMAGES} صور.`); continue; }
        const image = await fileToImageDataUrl(file);
        if (image) {
          result.images.push(image);
          result.files.push(file.name);
        } else {
          result.notes.push(`تعذر قراءة الصورة ${file.name}.`);
        }
      } else if (name.endsWith('.pdf') || file.type === 'application/pdf') {
        const source = await pdfToSource(file);
        result.text += `\n${source.text}`;
        result.images.push(...source.images.slice(0, Math.max(0, MAX_IMAGES - result.images.length)));
        result.files.push(file.name);
        result.pages += source.pages;
        result.notes.push(...source.notes);
      } else if (name.endsWith('.docx')) {
        result.text += `\n${await docxToText(file)}`;
        result.files.push(file.name);
      } else if (name.endsWith('.txt') || name.endsWith('.md') || file.type.startsWith('text/')) {
        result.text += `\n${normalizeExtractedText(await file.text())}`;
        result.files.push(file.name);
      } else {
        result.notes.push(`نوع الملف ${file.name} غير مدعوم. استخدم PDF أو Word أو صورة أو نص.`);
      }
    } catch (error) {
      result.notes.push(`تعذر قراءة ${file.name}: ${error instanceof Error ? error.message : 'خطأ'}`);
    }
  }
  result.text = normalizeExtractedText(result.text);
  const totalChars = result.images.reduce((sum, image) => sum + image.dataUrl.length, 0);
  if (totalChars > MAX_TOTAL_IMAGE_CHARS) {
    let running = 0;
    result.images = result.images.filter((image) => { running += image.dataUrl.length; return running <= MAX_TOTAL_IMAGE_CHARS; });
    result.notes.push('تم تقليل عدد الصفحات المرسلة بسبب الحجم. ارفع صفحات أقل للحصول على أفضل نتيجة.');
  }
  return result;
}
