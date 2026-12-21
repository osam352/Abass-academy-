import { describe, expect, it } from 'vitest';
import {
  classicalDictionaryReference,
  dictionaryEntries,
  searchDictionary,
  searchDictionaryWithRelated,
} from '../src/lib/dictionary';

describe('Arabic dictionary search', () => {
  it('normalizes tashkeel, alef forms, ta marbuta and the definite article', () => {
    for (const query of ['كتاب', 'كِتاب', 'الكتاب']) {
      expect(searchDictionary(query).some((entry) => entry.word === 'كتاب')).toBe(true);
    }
    for (const query of ['الأمانة', 'الأمَانة', 'الامانه']) {
      expect(searchDictionary(query).some((entry) => entry.word === 'الأمانة')).toBe(true);
    }
  });

  it('finds the requested entries from documented sources', () => {
    expect(searchDictionary('الفاعل').some((entry) => entry.word === 'الفاعل')).toBe(true);
    expect(searchDictionary('الصبر').some((entry) => entry.word === 'الصبر')).toBe(true);
  });

  it('searches documented meanings and tolerates one typing error without inventing entries', () => {
    expect(searchDictionary('متهلل').some((entry) => entry.word === 'باشًّا')).toBe(true);
    expect(searchDictionary('السياج').some((entry) => entry.word === 'السياج')).toBe(true);
    expect(searchDictionary('كتتب').some((entry) => entry.word === 'كتاب')).toBe(true);
    expect(searchDictionary('زقنبوت')).toEqual([]);
  });

  it('matches a partial word and a root without searching meanings or examples', () => {
    expect(searchDictionary('سياج').some((entry) => entry.word === 'السياج')).toBe(true);
    expect(searchDictionary('ك ت ب').some((entry) => entry.word === 'كتاب')).toBe(true);
    expect(searchDictionary('مفيد').some((entry) => entry.word === 'كتاب')).toBe(false);
  });

  it('keeps synonym matches separate from the requested word', () => {
    const result = searchDictionaryWithRelated('إخلاص');
    expect(result.matches.some((entry) => entry.word === 'الوفاء')).toBe(false);
    expect(result.related.some((item) => item.entry.word === 'الوفاء')).toBe(true);
    expect(searchDictionary('إخلاص')).toEqual([]);
  });

  it('does not return an unrelated or invented entry for an unknown word', () => {
    const result = searchDictionaryWithRelated('زقنبوت');
    expect(result.matches).toEqual([]);
    expect(result.related).toEqual([]);
  });

  it('includes the published vocabulary tables from both available lessons', () => {
    const expected = [
      'السياج', 'تتجلى', 'كنف', 'المغريات', 'ساحقة', 'النزال',
      'كفيلة', 'التتويج', 'الدنايا', 'التعصب', 'أحلك',
      'أسدوها', 'حصيفًا', 'الخلصاء', 'حري', 'يسعفك', 'العسرة',
      'باشًّا', 'مراء', 'الإيثار', 'التروي', 'موجدة', 'الزلل', 'عابر',
    ];
    for (const word of expected) {
      expect(dictionaryEntries.some((entry) => entry.word === word)).toBe(true);
    }
    expect(dictionaryEntries.filter((entry) => entry.lesson === 'أغلى من الذهب')).toHaveLength(11);
    expect(dictionaryEntries.filter((entry) => entry.lesson === 'الصداقة')).toHaveLength(13);
  });

  it('keeps Al-Qamus Al-Muhit as a verified auxiliary source', () => {
    expect(classicalDictionaryReference.title).toBe('القاموس المحيط');
    expect(classicalDictionaryReference.author).toContain('الفيروزآبادي');
    expect(classicalDictionaryReference.searchUrl).toContain('/القاموس-المحيط');
    const hasQamusWitness = dictionaryEntries.find((entry) => entry.word === 'حصيفًا');
    expect(hasQamusWitness?.lexicalSource).toContain('القاموس المحيط');
    expect(hasQamusWitness?.lexicalSourceUrl).toContain('/2343/');
    const unrelatedEntry = dictionaryEntries.find((entry) => entry.word === 'الخلصاء');
    expect(unrelatedEntry?.lexicalSource).toBeUndefined();
    expect(searchDictionary('حصيفًا').some((entry) => entry.word === 'حصيفًا')).toBe(true);
    expect(dictionaryEntries.every((entry) => Boolean(entry.source))).toBe(true);
    expect(dictionaryEntries.every((entry) => !entry.lexicalMeaning || Boolean(entry.lexicalSource && entry.lexicalSourceUrl))).toBe(true);
  });
});
