/** أنواع مشتركة بين السيرفر والمتصفح — بدون أي بيانات أو مفاتيح إجابة. */

export type ShatterOption = { label: string; emoji?: string };

export type PublicQuestion = {
  id: string;
  prompt: string;
  options: ShatterOption[];
  /** نسخة تانية من نفس السؤال — بدون إجابة صحيحة (التصحيح على السيرفر). */
  reask?: { prompt: string; options: ShatterOption[] };
};

export type PublicLesson = {
  id: string;
  grade: string;
  course: string;
  title: string;
  subtitle: string;
  rule: string;
  lessonHref?: string;
  questions: PublicQuestion[];
};

export type ShatterProgress = { stars: number; firstTry: number; done: boolean; updatedAt: number };
