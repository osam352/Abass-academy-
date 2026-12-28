/** أنواع ومخططات «ورقتي جاهزة» — مشتركة بين الواجهة والـ API والطباعة. */

export const WORKSHEET_TYPES = {
  worksheet: 'ورقة عمل',
  drill: 'تدريبات على الدرس',
  homework: 'واجب منزلي',
  revision: 'مراجعة شاملة',
  short_quiz: 'اختبار قصير',
  full_exam: 'امتحان متكامل',
} as const;
export type WorksheetType = keyof typeof WORKSHEET_TYPES;

export const QUESTION_KINDS = {
  mcq: 'اختيار من متعدد',
  true_false: 'صح وخطأ',
  fill_blank: 'أكمل',
  correct: 'صوّب',
  explain: 'علّل',
  short_answer: 'إجابة قصيرة',
  essay: 'مقالي',
  application: 'تطبيقي',
} as const;
export type QuestionKind = keyof typeof QUESTION_KINDS;

export const DIFFICULTIES = { easy: 'سهل', medium: 'متوسط', hard: 'صعب', mixed: 'متنوع' } as const;
export type Difficulty = keyof typeof DIFFICULTIES;

export const ANSWER_SPACES = { none: 'بدون مساحة', line: 'سطر واحد', lines: 'سطران', box: 'مربع إجابة', auto: 'حسب نوع السؤال' } as const;
export type AnswerSpace = keyof typeof ANSWER_SPACES;

export const SOURCE_MODES = { text: 'نص مكتوب', files: 'ملفات مرفوعة', bank: 'بنك الأسئلة' } as const;

export type WorksheetMeta = {
  grade: string;
  subject: string;
  branch: string;
  lesson: string;
  title: string;
  teacherName: string;
  term: string;
};

export type WorksheetSettings = {
  type: WorksheetType;
  count: number;
  difficulty: Difficulty;
  minutes: number;
  totalMarks: number;
  kinds: QuestionKind[];
  answerSpace: AnswerSpace;
  /** true = يلتزم بالمصدر فقط، false = يسمح بإضافة أمثلة عامة موسومة */
  sourceOnly: boolean;
};

export type WorksheetQuestion = {
  id: string;
  kind: QuestionKind;
  prompt: string;
  options: string[];
  answer: string;
  accepted: string[];
  explanation: string;
  marks: number;
  difficulty: 'easy' | 'medium' | 'hard';
  topic: string;
  /** المقطع الحرفي من نص الدرس الذي بُني عليه السؤال (توثيق المصدر) */
  sourceQuote?: string;
  /** مكان المقطع في الدرس كما ذكره النموذج (مثال: «صياغته — البند ٢») */
  sourceLocation?: string;
  /** نتيجة مراجعة الإجابة على المقطع المصدر: مؤكدة أو محتاجة مراجعة */
  verification?: 'verified' | 'unverified';
  /** سبب الحاجة للمراجعة أو ملاحظة التحقق */
  verificationNote?: string;
  /** عدد أسطر الإجابة المطبوعة (للأسئلة المقالية والتطبيقية) */
  answerLines: number;
};

export type WorksheetSourceInfo = {
  mode: keyof typeof SOURCE_MODES;
  /** ما قرأه النموذج فعليًا من المصدر (للمراجعة) */
  excerpt: string;
  files: string[];
  pages: number;
  chars: number;
};

export type Worksheet = {
  meta: WorksheetMeta;
  settings: WorksheetSettings;
  questions: WorksheetQuestion[];
  source: WorksheetSourceInfo;
  generatedAt: string;
  model: string;
  notes: string[];
};

export type GenerateRequest = {
  meta: WorksheetMeta;
  settings: WorksheetSettings;
  source: {
    text?: string;
    images?: { mime: string; dataUrl: string; name?: string }[];
    files?: string[];
    pages?: number;
  };
  /** 'full' = ورقة كاملة، 'single' = سؤال واحد إضافي/بديل */
  mode?: 'full' | 'single';
  /** عند mode='single': أنواع وأسئلة موجودة لمنع التكرار */
  existing?: { kind: QuestionKind; prompt: string }[];
  singleKind?: QuestionKind;
  /** ملاحظات المعلم على التوليد (مثال: ركّز على النحو فقط) */
  hint?: string;
};

export const defaultMeta = (): WorksheetMeta => ({
  grade: 'الصف الأول الإعدادي',
  subject: 'اللغة العربية',
  branch: 'القواعد النحوية',
  lesson: '',
  title: '',
  teacherName: 'الأستاذ أسامة عباس',
  term: 'الفصل الدراسي الأول',
});

export const defaultSettings = (): WorksheetSettings => ({
  type: 'worksheet',
  count: 10,
  difficulty: 'mixed',
  minutes: 30,
  totalMarks: 20,
  kinds: ['mcq', 'true_false', 'fill_blank', 'short_answer'],
  answerSpace: 'auto',
  sourceOnly: true,
});
