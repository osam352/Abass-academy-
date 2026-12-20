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

export function readBodyLines(body: string): BodyLine[] {
  return String(body ?? '')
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
