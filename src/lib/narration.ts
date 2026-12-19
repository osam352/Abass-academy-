/**
 * تجهيز نص الدرس للقراءة الصوتية.
 * الهدف: عربية مصرية نظيفة فقط — بدون أكواد برمجة، أسماء ملفات، روابط،
 * أو كلمات إنجليزية تقنية، مع الحفاظ على الترقيم العربي.
 */

const ENGLISH_TECH_WORDS = /\b(?:const|let|var|function|return|import|export|from|async|await|true|false|null|undefined|class|interface|type|select|insert|update|delete|where|public|storage|supabase|react|nextjs|typescript|javascript|html|css|sql|api|url|uuid|json|mp3|wav|mp4|pdf|http|https|www|src|href|div|span|span)\b/gi;

/** يحوّل نص الدرس إلى نص عربي صالح للقراءة الصوتية. */
export function arabicSpeechText(value: string): string {
  return String(value ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^\`]*`/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/www\.\S+/gi, ' ')
    .replace(/\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/^\s{0,3}#{1,6}\s*/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+[.)]\s+/gm, '')
    .replace(ENGLISH_TECH_WORDS, ' ')
    .replace(/[^\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\u0660-\u0669\u06F0-\u06F9\d\s،؛؟.!:()«»“”\-]/g, ' ')
    .replace(/[A-Za-z_{}<>/=\[\]$#@]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** نص الحكاية/الدرس كاملًا: العنوان ثم الوصف ثم الشرح ثم القاعدة. */
export function narrationText(title: string, parts: Array<string | null | undefined>): string {
  const all = [title, ...parts].filter((part): part is string => typeof part === 'string' && part.trim().length > 0);
  return arabicSpeechText(all.join('. '));
}

/** تقسيم النص إلى جمل قصيرة تناسب قراءة الجهاز (SpeechSynthesis). */
export function splitForSpeech(value: string, maxLength = 180): string[] {
  const clean = arabicSpeechText(value);
  if (!clean) return [];
  const sentences = clean.match(/[^.!?؟؛]+[.!?؟؛]?/g) ?? [clean];
  const chunks: string[] = [];
  let current = '';
  for (const sentence of sentences) {
    const part = sentence.trim();
    if (!part) continue;
    if ((current + ' ' + part).trim().length <= maxLength) {
      current = (current + ' ' + part).trim();
      continue;
    }
    if (current) chunks.push(current);
    if (part.length <= maxLength) {
      current = part;
      continue;
    }
    for (let i = 0; i < part.length; i += maxLength) chunks.push(part.slice(i, i + maxLength));
    current = '';
  }
  if (current) chunks.push(current);
  return chunks;
}
