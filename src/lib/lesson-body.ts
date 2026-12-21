/**
 * قراءة سطر من متن الدرس: يزيل تنسيق Markdown (عناوين #، وتغليظ **) ويعرف
 * هل السطر عنوان أصلًا. هذا يمنع ظهور «## أهداف الدرس» كما هي على الصفحة.
 */
export type BodyLine = { text: string; heading: boolean };

export function readBodyLine(raw: string): BodyLine | null {
  let line = String(raw ?? '').trim();
  if (!line) return null;

  let heading = false;
  const marked = line.match(/^#{1,6}\s*(.*)$/);
  if (marked) {
    heading = true;
    line = marked[1].trim();
  }

  line = line.replace(/^(\*\*|__)(.+)\1$/, '$2');
  line = line.replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1');
  line = line.replace(/(^|\s)\*([^*\n]+)\*(\s|$)/g, '$1$2$3');
  line = line.replace(/^\s*>\s?/, '');
  line = line.replace(/\s+#+\s*$/, '');
  line = line.trim();

  if (!line) return null;
  return { text: line, heading };
}

const HTML_TAG = /<\/?[a-z][^>]*>/i;
const ENTITIES: Record<string, string> = {
  '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'",
  '&rsquo;': '\u2019', '&lsquo;': '\u2018', '&ldquo;': '\u201c', '&rdquo;': '\u201d',
  '&mdash;': '\u2014', '&ndash;': '\u2013', '&hellip;': '\u2026',
};

function decodeEntities(text: string): string {
  return text
    .replace(/&#(\d{1,6});/g, (_m, code) => {
      const value = Number(code);
      return Number.isFinite(value) && value > 0 && value <= 0x10ffff ? String.fromCodePoint(value) : ' ';
    })
    .replace(/&[a-zA-Z]+;|&#x[0-9a-fA-F]+;/g, (entity) => ENTITIES[entity] ?? ' ');
}

/** يحوّل متنًا مكتوبًا بـHTML (من استيراد قديم) إلى أسطر نصية مقروءة مع الحفاظ على العناوين والقوائم. */
export function htmlToLines(html: string): string[] {
  let text = String(html ?? '');
  text = text.replace(/<br\s*\/?>/gi, '\n');
  text = text.replace(/<\/(p|div|section|article|li|tr|h[1-6]|blockquote)>/gi, '\n');
  text = text.replace(/<h([1-6])[^>]*>/gi, (_m, level) => '\n' + '#'.repeat(Math.min(6, Number(level) || 2)) + ' ');
  text = text.replace(/<li[^>]*>/gi, '\n- ');
  text = text.replace(/<[^>]+>/g, '');
  text = decodeEntities(text);
  return text.split('\n');
}

export function readBodyLines(body: string): BodyLine[] {
  const raw = String(body ?? '');
  const normalized = HTML_TAG.test(raw) ? htmlToLines(raw).join('\n') : raw;
  return normalized
    .split(/\r?\n|\\n/)
    .map(readBodyLine)
    .filter((line): line is BodyLine => Boolean(line));
}

/** كتلة عرض من متن الدرس: سطر نصي أو جدول حقيقي. */
export type BodyBlock =
  | { kind: 'line'; text: string; heading: boolean }
  | { kind: 'table'; head: string[]; rows: string[][] };

/** سطر جدول Markdown: يبدأ وينتهي بعمود |. */
function isTableRow(raw: string) {
  return /^\s*\|.*\|\s*$/.test(raw);
}

/** صف فاصل في جدول Markdown: |---|---| */
function isTableDivider(cells: string[]) {
  return cells.length > 0 && cells.every((cell) => /^:?-{2,}:?$/.test(cell.trim()));
}

function splitTableRow(raw: string): string[] {
  const inner = raw.trim().replace(/^\|/, '').replace(/\|$/, '');
  return inner.split('|').map((cell) => readBodyLine(cell)?.text ?? '');
}

/**
 * يقرأ متن الدرس ككتل: أسطر عادية (مع تنظيف Markdown) وجداول Markdown حقيقية.
 * الجدول = سطور متتالية تبدأ وتنتهي بـ |، وأول صف فيه هو رأس الجدول.
 */
export function readBodyBlocks(body: string): BodyBlock[] {
  const lines = String(body ?? '').split(/\r?\n|\\n/);
  const blocks: BodyBlock[] = [];
  let index = 0;
  while (index < lines.length) {
    const raw = lines[index];
    if (isTableRow(raw)) {
      const rows: string[][] = [];
      while (index < lines.length && isTableRow(lines[index])) {
        rows.push(splitTableRow(lines[index]));
        index += 1;
      }
      const bodyRows = rows.filter((cells) => !isTableDivider(cells));
      const width = bodyRows.reduce((max, cells) => Math.max(max, cells.length), 0);
      if (bodyRows.length && width > 1) {
        const [head, ...rest] = bodyRows;
        blocks.push({
          kind: 'table',
          head,
          rows: rest.map((cells) => Array.from({ length: head.length }, (_, i) => cells[i] ?? '')),
        });
      } else {
        for (const cells of bodyRows) {
          const line = readBodyLine(cells.join(' — '));
          if (line) blocks.push({ kind: 'line', ...line });
        }
      }
      continue;
    }
    const line = readBodyLine(raw);
    if (line) blocks.push({ kind: 'line', ...line });
    index += 1;
  }
  return blocks;
}
