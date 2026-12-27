import { describe, expect, it, vi } from 'vitest';

// الحزمة سيرفر-أونلي في التطبيق؛ في الاختبار بنستبدلها بلا حاجة.
vi.mock('server-only', () => ({}));

const { SHATTER_LESSONS, toPublicLesson, lessonsForGrade, getLesson } = await import('@/lib/shatter/packs');

describe('شاطر — حزم الدروس', () => {
  it('كل درس فيه أسئلة، وكل سؤال له إجابة صحيحة داخل الخيارات وشرح', () => {
    expect(SHATTER_LESSONS.length).toBeGreaterThan(0);
    for (const lesson of SHATTER_LESSONS) {
      expect(lesson.questions.length).toBeGreaterThan(0);
      expect(lesson.rule.length).toBeGreaterThan(20);
      for (const question of lesson.questions) {
        expect(question.options.length).toBeGreaterThanOrEqual(2);
        expect(question.correct).toBeGreaterThanOrEqual(0);
        expect(question.correct).toBeLessThan(question.options.length);
        expect(question.why.length).toBeGreaterThan(5);
        if (question.reask) {
          expect(question.reask.options.length).toBeGreaterThanOrEqual(2);
          expect(question.reask.correct).toBeGreaterThanOrEqual(0);
          expect(question.reask.correct).toBeLessThan(question.reask.options.length);
        }
      }
    }
  });

  it('الشكل اللي بيوصل للمتصفح مفيهوش إجابة صحيحة ولا شرح', () => {
    for (const lesson of SHATTER_LESSONS) {
      const json = JSON.stringify(toPublicLesson(lesson));
      expect(json).not.toContain('"correct"');
      expect(json).not.toContain('"why"');
    }
  });

  it('تصفية الصفوف بترجع دروس الصف بس', () => {
    const third = lessonsForGrade('الصف الثالث الإعدادي');
    expect(third.length).toBeGreaterThan(0);
    expect(third.every((lesson) => lesson.grade === 'الصف الثالث الإعدادي')).toBe(true);
    expect(lessonsForGrade('الصف السادس الابتدائي')).toEqual([]);
    expect(lessonsForGrade('')).toEqual([]);
  });

  it('بنلاقي الدرس بمعرّفه', () => {
    expect(getLesson('hamza-mutatarifa')?.title).toBe('الهمزة المتطرفة');
    expect(getLesson('nope')).toBeUndefined();
  });
});

describe('تنضيف رد الموديل', () => {
  it('بيشيل غلاف JSON والأكواد', async () => {
    const { sanitize } = await import('@/lib/shatter/ai');
    expect(sanitize('{"response":"الكسرة بتاخد نبرة."}')).toBe('الكسرة بتاخد نبرة.');
    expect(sanitize('```\nالفتحة بتاخد ألف.\n```')).toBe('الفتحة بتاخد ألف.');
    expect(sanitize('{"text":"  ساكن يعني على السطر  "}')).toBe('ساكن يعني على السطر');
    expect(sanitize('شرح عادي')).toBe('شرح عادي');
  });
});

describe('الإجابة بالصوت', () => {
  it('يفهم أرقام الخيارات بالعربي والفصحى والأرقام', async () => {
    const { pickOption } = await import('@/lib/shatter/voice');
    const options = ['حركة الحرف السابق لها', 'حركة الهمزة نفسها', 'عدد حروف الكلمة'];
    expect(pickOption('واحد', options)).toBe(0);
    expect(pickOption('التاني', options)).toBe(1);
    expect(pickOption('اتنين', options)).toBe(1);
    expect(pickOption('ثلاثة', options)).toBe(2);
    expect(pickOption('٢', options)).toBe(1);
    expect(pickOption('3', options)).toBe(2);
  });

  it('يفهم نص الخيار لو الكلام واضح', async () => {
    const { pickOption } = await import('@/lib/shatter/voice');
    const options = ['حركة الحرف السابق لها', 'حركة الهمزة نفسها', 'عدد حروف الكلمة'];
    expect(pickOption('حركة الهمزة نفسها', options)).toBe(1);
    expect(pickOption('عدد حروف الكلمة', options)).toBe(2);
  });

  it('مايخمنش لو الكلام مش واضح', async () => {
    const { pickOption } = await import('@/lib/shatter/voice');
    expect(pickOption('', ['أ', 'ب'])).toBe(-1);
    expect(pickOption('مش عارف', ['حركة الحرف السابق لها', 'عدد حروف الكلمة'])).toBe(-1);
    expect(pickOption('خمسة', ['أ', 'ب'])).toBe(-1);
  });
});
