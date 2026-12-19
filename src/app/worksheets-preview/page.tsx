import { notFound } from 'next/navigation';
import WorksheetBuilder from '@/components/worksheet-builder';
import PrintPreview from '@/components/print-preview';
import { defaultMeta, defaultSettings, type Worksheet } from '@/lib/worksheets/types';

export const dynamic = 'force-dynamic';

/** صفحة معاينة محلية فقط (تُفتح في التطوير أو عند WORKSHEET_DEMO=1) — لا تُنشر للطلاب. */
const demo: Worksheet = {
  meta: { ...defaultMeta(), title: 'ورقة عمل — اسم الفاعل', lesson: 'اسم الفاعل', grade: 'الصف الأول الإعدادي', branch: 'القواعد النحوية' },
  settings: { ...defaultSettings(), type: 'worksheet', count: 6, minutes: 30, totalMarks: 20, answerSpace: 'auto' },
  source: { mode: 'text', excerpt: 'اسم الفاعل يُصاغ من الفعل الثلاثي على وزن «فاعل»، مثل: كتب → كاتب، درس → دارس.', files: [], pages: 0, chars: 90 },
  generatedAt: new Date().toISOString(),
  model: 'demo',
  notes: [],
  questions: [
    {
      id: 'q1', kind: 'mcq', prompt: 'اختر اسم الفاعل من الفعل «كتب»:',
      options: ['كاتب', 'مكتوب', 'كتابة', 'يكتب'], answer: 'كاتب', accepted: [],
      explanation: 'اسم الفاعل من الفعل الثلاثي يُصاغ على وزن «فاعل»، فمن «كتب» يأتي «كاتب».',
      marks: 3, difficulty: 'easy', topic: 'صياغة اسم الفاعل', answerLines: 0,
    },
    {
      id: 'q2', kind: 'true_false', prompt: 'اسم الفاعل من الفعل «درس» هو «دارس».',
      options: [], answer: 'صح', accepted: [], explanation: 'الفعل «درس» ثلاثي، فاسم الفاعل منه على وزن فاعل: دارس.',
      marks: 3, difficulty: 'easy', topic: 'صياغة اسم الفاعل', answerLines: 0,
    },
    {
      id: 'q3', kind: 'fill_blank', prompt: 'اسم الفاعل من الفعل «فهم» هو ...........',
      options: [], answer: 'فاهم', accepted: [], explanation: 'على وزن فاعل: فاهم.',
      marks: 3, difficulty: 'medium', topic: 'صياغة اسم الفاعل', answerLines: 0,
    },
    {
      id: 'q4', kind: 'correct', prompt: 'صوّب الخطأ: «اسم الفاعل من الفعل (درس) هو مَدرُوس».',
      options: [], answer: 'الصواب: دارس',
      accepted: ['دارس'], explanation: 'اسم الفاعل من الثلاثي يُصاغ على وزن «فاعل»، و«مفعول» اسم مفعول لا اسم فاعل.',
      marks: 3, difficulty: 'medium', topic: 'اسم الفاعل من غير الثلاثي', answerLines: 2,
    },
    {
      id: 'q5', kind: 'explain', prompt: 'علّل: يُقال «مُجتهِد» ولا يُقال «اجتهد» عند وصف الطالب.',
      options: [], answer: 'لأن اسم الفاعل من الفعل غير الثلاثي «اجتهد» يُصاغ على وزن مضارعه مع ميم مضمومة وكسر ما قبل الآخر: مُجتهِد.',
      accepted: [], explanation: 'قاعدة اسم الفاعل من غير الثلاثي.',
      marks: 4, difficulty: 'hard', topic: 'اسم الفاعل من غير الثلاثي', answerLines: 2,
    },
    {
      id: 'q6', kind: 'short_answer', prompt: 'استخرج اسم الفاعل من الجملة: «العاملُ الماهرُ يُتقن عملَه».',
      options: [], answer: 'الماهر', accepted: ['ماهر'], explanation: 'الماهر اسم فاعل من «مهر» على وزن فاعل.',
      marks: 4, difficulty: 'medium', topic: 'استخراج اسم الفاعل', answerLines: 1,
    },
  ],
};

export default async function PreviewPage({ searchParams }: { searchParams?: { variant?: string } }) {
  if (process.env.NODE_ENV === 'production' && process.env.WORKSHEET_DEMO !== '1') notFound();
  const variant = searchParams?.variant ?? 'student';
  let worksheet = demo;
  const fixturePath = process.env.WORKSHEET_DEMO_FIXTURE;
  if (fixturePath) {
    try {
      const { readFileSync } = await import('node:fs');
      const parsed = JSON.parse(readFileSync(fixturePath, 'utf8'));
      const candidate = parsed?.worksheet ?? parsed;
      if (candidate?.questions?.length && candidate?.meta) worksheet = candidate;
    } catch {
      /* نكمل بالعينة الافتراضية */
    }
  }
  if (variant === 'ui') return <WorksheetBuilder initial={worksheet} initialResource={null} />;
  return <PrintPreview worksheet={worksheet} variant={variant === 'key' ? 'key' : 'student'} />;
}
