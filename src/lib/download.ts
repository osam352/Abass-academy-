// اسم الملف اللي المتصفح ينزّله بيه، مشان الرابط الموقّع ينزّل مباشرة بدل ما يفتح في العارض.
export function downloadName(title: string | null | undefined, path: string | null | undefined) {
  const ext = String(path ?? '').match(/\.[a-z0-9]{1,6}$/i)?.[0] ?? '';
  const base = String(title ?? '')
    .trim()
    .replace(/[\\/:*?"<>|\n\r\t]+/g, '-')
    .replace(/\s+/g, ' ')
    .slice(0, 80);
  return base ? base + ext : true;
}
