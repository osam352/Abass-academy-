/**
 * تحويل رابط فيديو الدرس إلى رابط تشغيل قابل للتضمين.
 * السبب: الدروس كانت بتخزّن رابط صفحة يوتيوب (watch?v=…) داخل <video src>،
 * والمتصفح بيرفضه (MEDIA_ERR_SRC_NOT_SUPPORTED) فالفيديو مايشتغلش أبدًا.
 */
const PATTERNS = [
  /youtube(?:-nocookie)?\.com\/watch\?(?:[^#]*&)?v=([A-Za-z0-9_-]{6,})/i,
  /youtu\.be\/([A-Za-z0-9_-]{6,})/i,
  /youtube(?:-nocookie)?\.com\/embed\/([A-Za-z0-9_-]{6,})/i,
  /youtube(?:-nocookie)?\.com\/shorts\/([A-Za-z0-9_-]{6,})/i,
  /youtube(?:-nocookie)?\.com\/live\/([A-Za-z0-9_-]{6,})/i,
];

export function youtubeId(url: string | null | undefined): string | null {
  const value = String(url ?? '').trim();
  if (!value) return null;
  for (const pattern of PATTERNS) {
    const match = value.match(pattern);
    if (match) return match[1];
  }
  return null;
}

/** رابط iframe جاهز لليوتيوب، أو null لو الرابط مش يوتيوب (يبقى <video> عادي). */
export function embedUrl(url: string | null | undefined): string | null {
  const id = youtubeId(url);
  return id ? 'https://www.youtube.com/embed/' + id + '?rel=0&modestbranding=1' : null;
}
