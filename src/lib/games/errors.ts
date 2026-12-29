import { NextResponse } from 'next/server';

/** رسالة عربية واضحة بدل الخطأ التقني لما ميجريشن الألعاب لسه ما اشتغلش على الداتابيز. */
export const GAMES_NOT_READY = 'الألعاب لسه بتتجهز، جرّب تاني قريب.';

/** الدالة مش موجودة في الداتابيز = الميجريشن (0033) لسه ما اشتغلش. */
export function isMissingFunctionError(message?: string | null): boolean {
  const text = String(message ?? '').toLowerCase();
  if (!text) return false;
  return (
    text.includes('could not find the function') ||
    text.includes('schema cache') ||
    text.includes('pgrst202') ||
    (text.includes('function') && text.includes('does not exist'))
  );
}

/** رد موحّد: خطأ عادي برسالته، أو رسالة «لسه بتتجهز» لو الدوال ناقصة. */
export function gameError(message?: string | null, status = 400) {
  if (isMissingFunctionError(message)) {
    // حالة متوقعة مش خطأ: بنرجّع 200 عشان كونسول المتصفح يفضل نضيف للطالب.
    return NextResponse.json({ ok: false, notReady: true, error: GAMES_NOT_READY });
  }
  return NextResponse.json({ ok: false, error: message || 'حصل خطأ، جرّب تاني.' }, { status });
}
