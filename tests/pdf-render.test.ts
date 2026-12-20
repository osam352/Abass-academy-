import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { renderWorksheetPdf, sanitizeText, toVisual } from '@/lib/worksheets/pdf';
import type { Worksheet } from '@/lib/worksheets/types';

const sample: Worksheet = {
  meta: {
    grade: 'الصف الأول الإعدادي',
    subject: 'اللغة العربية',
    branch: 'القواعد النحوية',
    lesson: 'اسم الفاعل',
    title: '',
    teacherName: 'الأستاذ أسامة عباس',
    term: 'الفصل الدراسي الأول',
  },
  settings: {
    type: 'worksheet',
    count: 8,
    difficulty: 'mixed',
    minutes: 30,
    totalMarks: 20,
    kinds: ['mcq', 'true_false', 'fill_blank', 'explain', 'essay'],
    answerSpace: 'auto',
    sourceOnly: true,
  },
  source: { mode: 'text', excerpt: 'نص المنهج', files: [], pages: 0, chars: 399 },
  generatedAt: '2026-12-20T00:00:00.000Z',
  model: 'gemini-3.5-flash-lite',
  notes: [],
  questions: [
    {
      id: 'q1',
      kind: 'mcq',
      prompt: 'ما هو وزن اسم الفاعل المصاغ من الفعل الثلاثي؟',
      options: ['فاعل', 'مفعول', 'فعّال', 'مفعل'],
      answer: 'فاعل',
      accepted: [],
      explanation: 'يُصاغ اسم الفاعل من الفعل الثلاثي على وزن فاعل: كتب ← كاتب.',
      marks: 2,
      difficulty: 'easy',
      topic: 'اسم الفاعل',
      answerLines: 0,
    },
    {
      id: 'q2',
      kind: 'true_false',
      prompt: 'اسم الفاعل من الفعل غير الثلاثي يُصاغ على وزن مضارعه مع ميم مضمومة وكسر ما قبل الآخر.',
      options: [],
      answer: 'صح',
      accepted: [],
      explanation: 'هذه هي القاعدة الصحيحة لصياغة اسم الفاعل من غير الثلاثي في النص.',
      marks: 2,
      difficulty: 'medium',
      topic: 'اسم الفاعل',
      answerLines: 0,
    },
    {
      id: 'q3',
      kind: 'fill_blank',
      prompt: 'اسم الفاعل اسم مشتق يدل على من قام بالفعل أو ........... به.',
      options: [],
      answer: 'اتصف',
      accepted: ['اتّصف', 'اتصف'],
      explanation: 'التعريف كما ورد في النص.',
      marks: 3,
      difficulty: 'easy',
      topic: 'اسم الفاعل',
      answerLines: 0,
    },
    {
      id: 'q4',
      kind: 'explain',
      prompt: 'علّل: نرفع الفاعل بعد اسم الفاعل في جملة «الكاتبُ الدرسَ مجتهدٌ».',
      options: [],
      answer: 'لأن اسم الفاعل يعمل عمل فعله، فيرفع الفاعل وينصب المفعول به.',
      accepted: [],
      explanation: 'اسم الفاعل يعمل عمل الفعل المضارع في رفع الفاعل ونصب المفعول به.',
      marks: 3,
      difficulty: 'medium',
      topic: 'عمل اسم الفاعل',
      answerLines: 2,
    },
    {
      id: 'q5',
      kind: 'mcq',
      prompt: 'أي الكلمات الآتية ليست من صيغ المبالغة؟',
      options: ['كتّاب', 'مِقدام', 'صبور', 'مكتوب'],
      answer: 'مكتوب',
      accepted: [],
      explanation: 'مكتوب اسم مفعول وليس صيغة مبالغة.',
      marks: 2,
      difficulty: 'medium',
      topic: 'صيغ المبالغة',
      answerLines: 0,
    },
    {
      id: 'q6',
      kind: 'fill_blank',
      prompt: 'استخرج اسم الفاعل من الجملة: «المُستخرِجُ النفطَ مجتهدٌ».',
      options: [],
      answer: 'المُستخرِج',
      accepted: ['المستخرج'],
      explanation: 'صيغ من الفعل استخرج على وزن مضارعه مع ميم مضمومة.',
      marks: 2,
      difficulty: 'hard',
      topic: 'اسم الفاعل',
      answerLines: 0,
    },
    {
      id: 'q7',
      kind: 'essay',
      prompt:
        'اكتب فقرة من ثلاثة أسطر تصف فيها زميلًا مجتهدًا، مستخدمًا اسم فاعلين من الفعل الثلاثي واسم فاعل واحدًا من الفعل غير الثلاثي، ثم بيّن وزن كل اسم منها.',
      options: [],
      answer: 'فقرة من إنشاء الطالب تشتمل على اسمي فاعل من الثلاثي (مثل: كاتب، دارس) واسم فاعل من غير الثلاثي (مثل: مُجتهِد)، مع بيان الأوزان.',
      accepted: [],
      explanation: 'تُقبل كل فقرة سليمة تحتوي على ثلاثة أسماء فاعل بالأوزان المطلوبة.',
      marks: 4,
      difficulty: 'hard',
      topic: 'تطبيق',
      answerLines: 5,
    },
    {
      id: 'q8',
      kind: 'true_false',
      prompt: 'صيغة «مِفعال» مثل «مِقدام» من صيغ المبالغة في اسم الفاعل.',
      options: [],
      answer: 'صح',
      accepted: [],
      explanation: 'مِفعال من صيغ المبالغة المشهورة.',
      marks: 2,
      difficulty: 'easy',
      topic: 'صيغ المبالغة',
      answerLines: 0,
    },
  ],
};

describe('renderWorksheetPdf', () => {
  it('يبني نسخة الطالب ونموذج الإجابة كملفات PDF صحيحة', async () => {
    const student = await renderWorksheetPdf(sample, 'student');
    const key = await renderWorksheetPdf(sample, 'key');
    const dir = '/tmp/ws-pdf';
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'student.pdf'), student);
    fs.writeFileSync(path.join(dir, 'key.pdf'), key);
    expect(student.byteLength).toBeGreaterThan(2000);
    expect(key.byteLength).toBeGreaterThan(student.byteLength);
    expect(Buffer.from(student.slice(0, 5)).toString()).toBe('%PDF-');
  });

  it('يحوّل الأسهم والرموز غير الموجودة في الخط لنص مقروء', () => {
    expect(sanitizeText('كتب ← كاتب')).toBe('كتب – كاتب');
    expect(sanitizeText('نص 🎯 فيه إيموجي')).toBe('نص فيه إيموجي');
  });

  it('يعيد ترتيب النص العربي للعرض من الشمال لليمين', () => {
    const visual = toVisual('اسم الفاعل');
    expect(visual.length).toBeGreaterThan(0);
    expect(visual).not.toBe('اسم الفاعل');
  });
});
