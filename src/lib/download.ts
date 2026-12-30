// اسم الملف اللي المتصفح ينزّله بيه + إضافة ?download للرابط الموقّع مشان ينزّل مباشرة بدل ما يفتح في العارض.
export function downloadName(title: string | null | undefined, path: string | null | undefined) {
  const ext = String(path ?? '').match(/\.[a-z0-9]{1,6}$/i)?.[0] ?? '';
  const base = String(title ?? '')
    .trim()
    .replace(/[\\/:*?"<>|\n\r\t]+/g, '-')
    .replace(/\s+/g, ' ')
    .slice(0, 80);
  return base ? base + ext : true;
}

// بنضيف الـdownload بنفسنا: createSignedUrl بتعمل ترميز مزدوج للاسم العربي فيطلع اسم الملف مشفّر.
export function withDownload(signedUrl: string | null | undefined, name: string | true) {
  if (!signedUrl) return null;
  const sep = signedUrl.includes('?') ? '&' : '?';
  return signedUrl + sep + 'download=' + (name === true ? '' : encodeURIComponent(name));
}
