/** Mirrors the SQL function norm_ar(): strips tashkeel/tatweel, unifies alef/ya/ta-marbuta forms, collapses spaces. */
export function normAr(t: string | null | undefined): string {
  return (t ?? '')
    .replace(/[\\u064B-\\u065F\\u0670\\u0640]/g, '')
    .replace(/[إأآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/\\s+/g, ' ').trim();
}
/** Client-side helper for UX only (never used for grading; grading is in the database). */
export const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

/** The supported grades, grouped by educational stage for consistent navigation. */
export const GRADE_GROUPS = [
  {
    label: 'المرحلة الابتدائية',
    grades: [
      'الصف الأول الابتدائي',
      'الصف الثاني الابتدائي',
      'الصف الثالث الابتدائي',
      'الصف الرابع الابتدائي',
      'الصف الخامس الابتدائي',
      'الصف السادس الابتدائي',
    ],
  },
  {
    label: 'المرحلة الإعدادية',
    grades: [
      'الصف الأول الإعدادي',
      'الصف الثاني الإعدادي',
      'الصف الثالث الإعدادي',
    ],
  },
] as const;

export const GRADES = GRADE_GROUPS.flatMap((group) => [...group.grades]);

/** Arabic subject branches shared by student browsing and course management. */
export const ARABIC_BRANCHES = ['التعبير', 'القراءة', 'النصوص', 'القواعد النحوية', 'الإملاء'] as const;

export const QTYPES: Record<string, string> = { mcq: 'اختيار من متعدد', true_false: 'صح وخطأ', short_answer: 'إجابة قصيرة', fill_blank: 'أكمل', extract: 'استخرج', parse: 'أعرب' };
export const RKIND: Record<string, string> = { note: 'مذكرة', summary: 'ملخص', worksheet: 'ورقة عمل', exam: 'امتحان', mindmap: 'خريطة ذهنية', pdf: 'ملف PDF', revision: 'مراجعة' };
