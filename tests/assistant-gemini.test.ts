import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GEMINI_MODEL,
  GEMINI_FALLBACK_MODELS,
  geminiBlockReason,
  geminiFinishReason,
  geminiModelCandidates,
  geminiText,
  normalizeGeminiModel
} from '@/lib/assistant/gemini';

describe('تطبيع اسم نموذج Gemini', () => {
  it('يستخدم الافتراضي عند غياب القيمة', () => {
    expect(normalizeGeminiModel(undefined)).toBe(DEFAULT_GEMINI_MODEL);
    expect(normalizeGeminiModel('')).toBe(DEFAULT_GEMINI_MODEL);
    expect(normalizeGeminiModel('   ')).toBe(DEFAULT_GEMINI_MODEL);
  });

  it('يقبل بادئة google/ وبادئة models/', () => {
    expect(normalizeGeminiModel('google/gemini-3.5-flash-lite')).toBe('gemini-3.5-flash-lite');
    expect(normalizeGeminiModel('models/gemini-3.1-flash-lite')).toBe('gemini-3.1-flash-lite');
    expect(normalizeGeminiModel('gemini-3.5-flash-lite')).toBe('gemini-3.5-flash-lite');
  });

  it('لا يترك الافتراضي نموذجًا متوقفًا', () => {
    expect(DEFAULT_GEMINI_MODEL).not.toBe('gemini-2.5-flash');
  });
});

describe('قائمة النماذج المرشحة', () => {
  it('تبدأ بالنموذج المطلوب ثم البدائل', () => {
    expect(geminiModelCandidates('gemini-3.5-flash-lite')).toEqual(['gemini-3.5-flash-lite', ...GEMINI_FALLBACK_MODELS]);
  });

  it('لا تكرر النموذج نفسه', () => {
    const list = geminiModelCandidates(GEMINI_FALLBACK_MODELS[0]);
    expect(new Set(list).size).toBe(list.length);
    expect(list[0]).toBe(GEMINI_FALLBACK_MODELS[0]);
  });

  it('تستخدم الافتراضي عند عدم ضبط GEMINI_MODEL', () => {
    expect(geminiModelCandidates(process.env.NOT_SET_MODEL)[0]).toBe(DEFAULT_GEMINI_MODEL);
  });
});

describe('قراءة رد generateContent', () => {
  it('تجمع أجزاء النص وتزيل الفراغات الطرفية', () => {
    const payload = { candidates: [{ content: { parts: [{ text: '  هدف ' }, { text: 'الدرس  ' }] } }] };
    expect(geminiText(payload)).toBe('هدف الدرس');
  });

  it('ترجع نصًا فارغًا عند رد بلا أجزاء', () => {
    expect(geminiText(null)).toBe('');
    expect(geminiText({ candidates: [] })).toBe('');
    expect(geminiText({ candidates: [{ content: {} }] })).toBe('');
  });

  it('تقرأ سبب التوقف وسبب الحجب', () => {
    expect(geminiFinishReason({ candidates: [{ finishReason: 'MAX_TOKENS' }] })).toBe('MAX_TOKENS');
    expect(geminiFinishReason({})).toBe('');
    expect(geminiBlockReason({ promptFeedback: { blockReason: 'SAFETY' } })).toBe('SAFETY');
    expect(geminiBlockReason({})).toBe('');
  });
});
