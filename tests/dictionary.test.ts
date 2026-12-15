import { describe, expect, it } from 'vitest';
import { searchDictionary } from '../src/lib/dictionary';

describe('Arabic dictionary search', () => {
  it('normalizes tashkeel and supports the definite article', () => {
    expect(searchDictionary('أَمَانَة').some((entry) => entry.word === 'الأمانة')).toBe(true);
    expect(searchDictionary('الكتاب').some((entry) => entry.word === 'كتاب')).toBe(true);
    expect(searchDictionary('كِتاب').some((entry) => entry.word === 'كتاب')).toBe(true);
  });

  it('supports partial matching against existing entries', () => {
    expect(searchDictionary('أمان').some((entry) => entry.word === 'الأمانة')).toBe(true);
  });

  it('does not invent meanings for unknown words', () => {
    expect(searchDictionary('كلمة غير موجودة')).toEqual([]);
  });
});
