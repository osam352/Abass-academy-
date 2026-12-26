/**
 * نموذج محتوى «مسار المذاكرة» و«بنك الأسئلة» لدرس واحد.
 *
 * كل النصوص والأسئلة تُؤخذ من مادة الدرس المنشورة على المنصة،
 * ويُذكر مع كل سؤال موضعه في الدرس (source) حتى يُراجع بسهولة.
 */

export type StudyQuestionLevel = 'تذكر' | 'فهم' | 'تطبيق' | 'استنتاج';
export type StudyQuestionMode = 'practice' | 'quiz';

export type StudyQuestion = {
  id: string;
  level: StudyQuestionLevel;
  mode: StudyQuestionMode;
  prompt: string;
  options: string[];
  /** فهرس الإجابة الصحيحة داخل options (يبدأ من صفر). */
  answer: number;
  /** شرح الإجابة من نص الدرس، لا تصحيح فقط. */
  explanation: string;
  /** موضع السؤال في الدرس: المفردات، النص، الأفكار الفرعية... */
  source: string;
};

export type StudyPathContent = {
  lessonId: string;
  lessonTitle: string;
  grade: string;
  subject: string;
  passage: { heading: string; paragraphs: string[] };
  explain: {
    blocks: {
      heading: string;
      body?: string;
      points?: string[];
      pairs?: { wrong: string; right: string }[];
    }[];
    vocabulary: { word: string; meaning: string }[];
  };
  workedExample: {
    question: string;
    steps: { label: string; text: string }[];
    answer: string;
    source: string;
  };
  questions: StudyQuestion[];
};

export const LEVELS: StudyQuestionLevel[] = ['تذكر', 'فهم', 'تطبيق', 'استنتاج'];
