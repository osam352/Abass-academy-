'use client';

/**
 * محرك قراءة PDF داخل المتصفح (pdfjs) — كل الحساب على الجهاز، مفيش أي رفع لسيرفر.
 */

export type PdfHandle = { doc: any; bytes: Uint8Array; pages: number };

export async function loadPdf(file: File): Promise<PdfHandle> {
  const pdfjs: any = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!(bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46)) {
    throw new Error(`الملف «${file.name}» مش PDF سليم. اختار ملف PDF تاني.`);
  }
  let doc: any;
  try {
    doc = await pdfjs.getDocument({ data: bytes, isEvalSupported: false }).promise;
  } catch (error) {
    const name = (error as { name?: string })?.name ?? '';
    if (name === 'PasswordException' || /password/i.test(String((error as Error)?.message ?? ''))) {
      throw new Error(`الملف «${file.name}» محمي بكلمة مرور. افتحه على جهازك وشيل كلمة المرور الأول، وبعدها ارفعه هنا تاني.`);
    }
    throw new Error(`تعذّر فتح «${file.name}»: ممكن يكون تالف أو مش PDF سليم.`);
  }
  return { doc, bytes, pages: Number(doc.numPages) || 0 };
}

export type RenderOptions = { scale: number; type?: 'image/jpeg' | 'image/png'; quality?: number };

export async function renderPage(doc: any, pageNumber: number, options: RenderOptions): Promise<{ blob: Blob; width: number; height: number }> {
  const page = await doc.getPage(pageNumber);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: options.scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('المتصفح مش قادر يرسم صفحات PDF. جرّب متصفح تاني أو حدّثه.');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: context, viewport, canvas }).promise;
  const type = options.type ?? 'image/jpeg';
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), type, options.quality ?? 0.9);
  });
  canvas.width = 0;
  canvas.height = 0;
  if (!blob) throw new Error('تعذّر تحويل صفحة PDF إلى صورة داخل المتصفح. جرّب متصفح تاني.');
  return { blob, width: Math.round(base.width), height: Math.round(base.height) };
}

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;

/** علامات التشكيل والتطويل: ممنوع نضيف مسافة قبلها أو بعدها. */
const MARKS = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/;

/** يبني سطور النص من عناصر pdfjs: يجمع اللي على نفس السطر ويرتّب العربي من اليمين. */
export function buildLines(items: any[]): string[] {
  type Piece = { x: number; end: number; text: string };
  const rows: { y: number; pieces: Piece[] }[] = [];
  for (const item of items) {
    const text = typeof item?.str === 'string' ? item.str : '';
    if (!text.trim()) continue;
    const transform = Array.isArray(item?.transform) ? item.transform : [1, 0, 0, 1, 0, 0];
    const x = Number(transform[4]) || 0;
    const y = Number(transform[5]) || 0;
    const width = Number(item?.width) || 0;
    let row = rows.find((candidate) => Math.abs(candidate.y - y) <= 2.5);
    if (!row) {
      row = { y, pieces: [] };
      rows.push(row);
    }
    row.pieces.push({ x, end: x + width, text });
  }
  rows.sort((a, b) => b.y - a.y);
  return rows
    .map((row) => {
      const arabic = row.pieces.some((piece) => ARABIC.test(piece.text));
      const pieces = row.pieces.slice().sort((a, b) => {
        if (Math.abs(a.x - b.x) > 0.01) return arabic ? b.x - a.x : a.x - b.x;
        // حروف بتطلع بعرض صفر (زي الألف في «لا») بتاخد نفس x بتاع الحرف اللي بعدها،
        // فبنفصل بينهم بنهاية الحرف عشان «لا» تطلع لام بعدين ألف، مش العكس.
        return arabic ? b.end - a.end : a.end - b.end;
      });
      let line = '';
      let previous: Piece | null = null;
      for (const piece of pieces) {
        if (previous) {
          const gap = arabic ? previous.x - piece.end : piece.x - previous.end;
          const touchesMark = MARKS.test(line.slice(-1)) || MARKS.test(piece.text.slice(0, 1));
          const needsSpace = !touchesMark && gap > 1.2 && !/\s$/.test(line) && !/^\s/.test(piece.text);
          if (needsSpace) line += ' ';
        }
        line += piece.text;
        previous = piece;
      }
      return line.replace(/\s+/g, ' ').trim();
    })
    .filter((line) => line.length > 0)
    .map((line) => line.normalize('NFKC'));
}

export async function extractPageLines(doc: any, pageNumber: number): Promise<string[]> {
  const page = await doc.getPage(pageNumber);
  const content = await page.getTextContent();
  return buildLines(Array.isArray(content?.items) ? content.items : []);
}
