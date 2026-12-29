import { describe, expect, it } from 'vitest';
import { GAMES_NOT_READY, isMissingFunctionError } from '@/lib/games/errors';

describe('رسالة الألعاب لما الميجريشن لسه ما اشتغلش', () => {
  it('بيعرف خطأ الدالة الناقصة من Supabase', () => {
    expect(isMissingFunctionError('Could not find the function public.game_lookup(p_code) in the schema cache')).toBe(true);
    expect(isMissingFunctionError('function public.game_lookup(p_code => text) does not exist')).toBe(true);
    expect(isMissingFunctionError('PGRST202')).toBe(true);
  });

  it('مش بيحوّل أخطاء اللعبة العادية لرسالة «لسه بتتجهز»', () => {
    expect(isMissingFunctionError('الاسم ده مستخدم في الغرفة')).toBe(false);
    expect(isMissingFunctionError('الوقت خلص.')).toBe(false);
    expect(isMissingFunctionError('')).toBe(false);
    expect(isMissingFunctionError(null)).toBe(false);
  });

  it('الرسالة عربية وواضحة', () => {
    expect(GAMES_NOT_READY).toContain('لسه بتتجهز');
  });
});
