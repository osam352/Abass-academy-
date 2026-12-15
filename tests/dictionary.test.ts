import { describe, expect, it } from 'vitest';
import { classicalDictionaryReference, dictionaryEntries, searchDictionary } from '../src/lib/dictionary';

describe('Arabic dictionary search', () => {
  it('normalizes tashkeel and supports the definite article', () => {
    expect(searchDictionary('أَمَانَة').some((entry) => entry.word === 'الأمانة')).toBe(true);
    expect(searchDictionary('الكتاب').some((entry) => entry.word === 'كتاب')).toBe(true);
    expect(searchDictionary('كِتاب').some((entry) => entry.word === 'كتاب')).toBe(true);
  });

  it('supports partial matching against existing entries', () => {
    expect(searchDictionary('أمان').some((entry) => entry.word === 'الأمانة')).toBe(true);
  });

  it('includes verified vocabulary from the published grade-nine lessons', () => {
    expect(searchDictionary('السياج').some((entry) => entry.lesson === 'أغلى من الذهب')).toBe(true);
    expect(searchDictionary('حصيفًا').some((entry) => entry.lesson === 'الصداقة')).toBe(true);
    expect(searchDictionary('العسرة').some((entry) => entry.antonym?.includes('اليسر'))).toBe(true);
    expect(searchDictionary('التعصب').some((entry) => entry.meaning === 'التشدد.')).toBe(true);
  });

  it('registers Al-Qamus Al-Muhit as an auxiliary source without replacing school meanings', () => {
    expect(classicalDictionaryReference.title).toBe('القاموس المحيط');
    expect(classicalDictionaryReference.author).toContain('الفيروزآبادي');
    expect(searchDictionary('الأمانة')[0].meaning).toBe('حفظ الحقوق وأداء ما اؤتمن الإنسان عليه.');
    expect(dictionaryEntries.every((entry) => !entry.lexicalMeaning || Boolean(entry.lexicalSource))).toBe(true);
    const karam = searchDictionary('الكرم')[0];
    expect(karam.lexicalMeaning).toContain('ضد اللؤم');
    expect(karam.lexicalSourceUrl).toContain('/7087/');
    expect(searchDictionary('ضد اللؤم').some((entry) => entry.word === 'الكرم')).toBe(true);
    expect(searchDictionary('العسرة')[0].lexicalMeaning).toContain('خلاف الميسرة');
    expect(searchDictionary('الوفاء')[0].lexicalMeaning).toContain('ضد الغدر');
    expect(searchDictionary('ضد الغدر').some((entry) => entry.word === 'الوفاء')).toBe(true);
    expect(searchDictionary('الفضيلة')[0].lexicalMeaning).toContain('الدرجة الرفيعة');
    expect(searchDictionary('النجاح')[0].lexicalMeaning).toContain('الظفر بالشيء');
  });

  it('does not invent meanings for unknown words', () => {
    expect(searchDictionary('كلمة غير موجودة')).toEqual([]);
  });
});
