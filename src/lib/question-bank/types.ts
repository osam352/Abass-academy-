/** أنواع ومخططات بنك الأسئلة المركزي — مشتركة بين الصفحات والسيرفر. */

export const BANK_TYPES = {
  mcq: 'اختيار من متعدد',
  true_false: 'صح أو خطأ',
  fill_blank: 'أكمل',
  short_answer: 'أجب عن السؤال',
  explain: 'علل',
  extract: 'استخرج',
  comprehension: 'فهم واستيعاب',
  grammar: 'قواعد وتطبيق',
  essay: 'تعبير كتابي',
} as const;
export type BankType = keyof typeof BANK_TYPES;

export const BANK_STATUSES = {
  draft: 'مسودة',
  in_review: 'قيد المراجعة',
  approved: 'معتمد',
  rejected: 'مرفوض',
} as const;
export type BankStatus = keyof typeof BANK_STATUSES;

export const BANK_DIFFICULTIES = { easy: 'سهل', medium: 'متوسط', hard: 'متقدم' } as const;
export type BankDifficulty = keyof typeof BANK_DIFFICULTIES;

/** فروع المادة كما في المنهج: قراءة، نصوص، نحو، إملاء، تعبير. */
export const BANK_BRANCHES = ['القراءة', 'النصوص', 'القواعد النحوية', 'الإملاء', 'التعبير'] as const;

export const BANK_GRADING_MODES = {
  auto_option: 'اختيار آلي',
  auto_exact: 'مطابقة نصية',
  auto_elements: 'عناصر مطلوبة',
  auto_keywords: 'كلمات مفتاحية',
  manual: 'مراجعة يدوية',
} as const;

/** أنواع أسئلة الاختبارات الحالية مقابل أنواع البنك (للاستيراد). */
export const QUIZ_TYPE_TO_BANK: Record<string, BankType> = {
  mcq: 'mcq',
  true_false: 'true_false',
  fill_blank: 'fill_blank',
  short_answer: 'short_answer',
  extract: 'extract',
  parse: 'grammar',
};

export const TYPES_WITH_OPTIONS: BankType[] = ['mcq', 'true_false'];

export type BankQuestionInput = {
  grade: string;
  subject: string;
  term: string;
  unit_title: string;
  lesson_id: string | null;
  lesson_title: string;
  branch: string;
  type: BankType;
  prompt: string;
  points: number;
  difficulty: BankDifficulty;
  skill: string;
  status: BankStatus;
  explanation: string;
  grading_mode: string | null;
  correct_option_position: number | null;
  accepted_answers: string[];
  keywords: string[];
  required_elements: string[];
  source_book: string;
  source_page: string;
  source_quote: string;
  source_verified: boolean;
  options: string[];
  review_note: string;
};

export type BankQuestionRow = BankQuestionInput & {
  id: string;
  fingerprint: string;
  origin: 'manual' | 'import' | 'ai' | 'seed';
  origin_ref: string | null;
  created_at: string;
  updated_at: string;
  reviewed_at: string | null;
  used_in_exams: number;
};

export type BankFilters = {
  q: string;
  grade: string;
  type: string;
  difficulty: string;
  status: string;
  branch: string;
  lesson: string;
  doc: string;
  used: string;
};
