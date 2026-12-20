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
