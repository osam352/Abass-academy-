import 'server-only';

/**
 * شاطر — حزم الدروس.
 *
 * كل حزمة مبنية من دروس المنصة وبنك الأسئلة الحقيقي (نفس نص السؤال والخيارات
 * والإجابة الصحيحة والشرح المخزّن للمعلم). الأسئلة هنا محفوظة على السيرفر فقط،
 * والطالب يستلم نص السؤال والخيارات بدون مفتاح الإجابة.
 *
 * ليه ملف مش جدول في قاعدة البيانات: إضافة جدول جديد محتاجة تنفيذ SQL في Supabase،
 * ودي حاجة مش متاحة من الكود. الملف بيشتغل على طول، وترقية الحزمة لجدول حقيقي
 * هي الخطوة الجاية لما نوسّع لكل الدروس.
 */

import type { PublicLesson, PublicQuestion, ShatterOption } from './types';

export type ShatterQuestion = {
  id: string;
  prompt: string;
  options: ShatterOption[];
  correct: number;
  /** الشرح المخزّن في بنك الأسئلة — مرجع أكيد لو الذكاء الاصطناعي وقع. */
  why: string;
  /** نفس الفكرة بصيغة تانية، بتتسأل بعد الغلط. */
  reask?: { prompt: string; options: ShatterOption[]; correct: number; why: string };
};

export type ShatterLesson = {
  id: string;
  grade: string;
  course: string;
  title: string;
  subtitle: string;
  /** نص القاعدة كما في الدرس — بيتبني عليه شرح الذكاء الاصطناعي. */
  rule: string;
  /** مقتطف من الدرس نفسه، مرجع للشرح. */
  grounding: string;
  /** صفحة الدرس في المنصة (الفيديو والشرح الكامل). */
  lessonHref?: string;
  /** معرّف الدرس في المنصة لتسجيل الإكمال. */
  platformLessonId?: string;
  questions: ShatterQuestion[];
};

export type { PublicLesson, PublicQuestion, ShatterOption };

export const SHATTER_LESSONS: ShatterLesson[] = [
  {
    id: 'hamza-mutatarifa',
    grade: 'الصف الثالث الإعدادي',
    course: 'الإملاء',
    title: 'الهمزة المتطرفة',
    subtitle: 'نكتب الهمزة في آخر الكلمة صح، ونعرف ليه اتكتبت كده.',
    rule: 'الهمزة المتطرفة تُكتب على حرف يناسب أقوى الحركتين: الكسرة، ثم الضمة، ثم الفتحة، ثم السكون. ما قبلها مفتوح ← على الألف (ملجأ). مضموم ← على الواو (لؤلؤ). مكسور ← على نبرة (شاطئ). ساكن ← على السطر (شيء).',
    grounding: `الهمزة المتطرفة هي الهمزة التي تقع في آخر الكلمة.
وتُكتب على حرف يناسب أقوى الحركتين: حركتها وحركة ما قبلها، وترتيب القوة: الكسرة، ثم الضمة، ثم الفتحة، ثم السكون.
إن كانت الهمزة ساكنة ننظر إلى حركة ما قبلها فقط:
ما قبلها مفتوح ← على الألف: ملجأ، مرفأ، نبأ، مبدأ.
ما قبلها مضموم ← على الواو: تباطؤ، لؤلؤ، تكافؤ.
ما قبلها مكسور ← على نبرة: شاطئ، قارئ، مبتدئ.
ما قبلها ساكن ← مفردة على السطر: شيء، سماء، بناء، دفء.
الفرق بين المتطرفة والمتوسطة: المتوسطة في وسط الكلمة مثل سأل ومسألة ومؤمن وبئر ورأس، والمتطرفة في آخرها مثل قرأ ومرفأ وشاطئ.`,
    lessonHref: '/dashboard/lessons/cb1a9de5-1abf-4300-855f-554ba6349bd4',
    platformLessonId: 'cb1a9de5-1abf-4300-855f-554ba6349bd4',
    questions: [
      {
        id: 'q1',
        prompt: 'على أي أساس ترسم الهمزة المتطرفة؟',
        options: [{ label: 'حركة الحرف السابق لها' }, { label: 'حركة الهمزة نفسها' }, { label: 'عدد حروف الكلمة' }],
        correct: 0,
        why: 'رسم الهمزة المتطرفة يتحدد بحركة الحرف الذي قبلها.',
        reask: {
          prompt: 'إيه أهم حاجة بنبص لها قبل ما نكتب الهمزة في آخر الكلمة؟',
          options: [{ label: 'حركة الحرف اللي قبل الهمزة' }, { label: 'طول الكلمة' }, { label: 'معنى الكلمة' }],
          correct: 0,
          why: 'القاعدة كلها مبنية على حركة ما قبل الهمزة.'
        }
      },
      {
        id: 'q2',
        prompt: 'كيف تكتب الهمزة في كلمة «قارئ»؟',
        options: [{ label: 'على نبرة' }, { label: 'على واو' }, { label: 'على ألف' }],
        correct: 0,
        why: 'سبق الهمزة كسر، والكسرة يناسبها النبرة.',
        reask: {
          prompt: '«قارئ» همزتها اتكتبت على نبرة (ياء) ليه؟',
          options: [{ label: 'لأن اللي قبلها مكسور' }, { label: 'لأن اللي قبلها مفتوح' }, { label: 'لأن الكلمة اسم فاعل' }],
          correct: 0,
          why: 'الكسرة أقوى الحركات، فبتاخد النبرة.'
        }
      },
      {
        id: 'q3',
        prompt: 'كيف تكتب الهمزة في كلمة «ملجأ»؟',
        options: [{ label: 'على ألف' }, { label: 'على واو' }, { label: 'على السطر' }],
        correct: 0,
        why: 'سبق الهمزة فتح، والفتحة يناسبها الألف.',
        reask: {
          prompt: 'كلمة زي «ملجأ» و«مبدأ» همزتها على إيه؟',
          options: [{ label: 'على ألف' }, { label: 'على نبرة' }, { label: 'على واو' }],
          correct: 0,
          why: 'الفتحة يناسبها الألف.'
        }
      },
      {
        id: 'q4',
        prompt: 'كُتبت الهمزة في كلمة «شاطئ» على نبرة لأن ما قبلها:',
        options: [{ label: 'مفتوح' }, { label: 'مضموم' }, { label: 'مكسور' }, { label: 'ساكن' }],
        correct: 2,
        why: 'ما قبل الهمزة في «شاطئ» مكسور، والكسرة أقوى الحركتين، فكُتبت على نبرة.',
        reask: {
          prompt: 'لو اللي قبل الهمزة مكسور، نكتبها على إيه؟',
          options: [{ label: 'نبرة' }, { label: 'ألف' }, { label: 'واو' }],
          correct: 0,
          why: 'الكسرة ← نبرة، زي شاطئ وقارئ.'
        }
      },
      {
        id: 'q5',
        prompt: 'ما الصحيح في كتابة الهمزة المتطرفة بعد حرف ساكن؟',
        options: [{ label: 'شيء' }, { label: 'شيأ' }, { label: 'شيؤ' }],
        correct: 0,
        why: 'بعد السكون تكتب الهمزة المتطرفة على السطر.',
        reask: {
          prompt: 'لو اللي قبل الهمزة ساكن، زي «دفء»، نكتبها على إيه؟',
          options: [{ label: 'على السطر' }, { label: 'على واو' }, { label: 'على ألف' }],
          correct: 0,
          why: 'السكون ← الهمزة على السطر.'
        }
      },
      {
        id: 'q6',
        prompt: 'الجملة التي كُتبت فيها الهمزة المتطرفة كتابة صحيحة:',
        options: [{ label: 'قرأت عن مبدء المشروع.' }, { label: 'قرأت عن مبدأ المشروع.' }, { label: 'قرأت عن مبدؤ المشروع.' }, { label: 'قرأت عن مبدئ المشروع.' }],
        correct: 1,
        why: 'ما قبل الهمزة في «مبدأ» مفتوح، فتُكتب الهمزة على الألف.',
        reask: {
          prompt: 'في «مبدأ» الهمزة على ألف ليه؟',
          options: [{ label: 'لأن اللي قبلها مفتوح' }, { label: 'لأنها في آخر الكلمة بس' }, { label: 'لأن الكلمة فيها أربع حروف' }],
          correct: 0,
          why: 'الفتحة يناسبها الألف.'
        }
      },
      {
        id: 'q7',
        prompt: 'تُكتب الهمزة المتطرفة على الواو إذا كان ما قبلها مضمومًا.',
        options: [{ label: 'صح' }, { label: 'خطأ' }],
        correct: 0,
        why: 'الضمة أقوى الحركتين، فتُكتب الهمزة المتطرفة على الواو، مثل: لؤلؤ، تكافؤ.',
        reask: {
          prompt: '«لؤلؤ» و«تكافؤ» همزتهم على واو ليه؟',
          options: [{ label: 'لأن اللي قبلها مضموم' }, { label: 'لأن اللي قبلها ساكن' }, { label: 'لأنها كلمة قديمة' }],
          correct: 0,
          why: 'الضمة ← واو.'
        }
      },
      {
        id: 'q8',
        prompt: 'كُتبت همزة «دفء» على السطر لأن ما قبلها .........',
        options: [{ label: 'ساكن' }, { label: 'مفتوح' }, { label: 'مكسور' }],
        correct: 0,
        why: 'الفاء في «دفء» ساكنة، والسكون قبل الهمزة المتطرفة يجعلها على السطر.',
        reask: {
          prompt: 'الهمزة اللي قبلها ساكن بتتكتب فين؟',
          options: [{ label: 'على السطر' }, { label: 'على نبرة' }, { label: 'على واو' }],
          correct: 0,
          why: 'السكون ← على السطر، زي شيء وسماء وبناء.'
        }
      }
    ]
  },
  {
    id: 'horoofi',
    grade: 'الصف الأول الابتدائي',
    course: 'حروفي وكلماتي',
    title: 'حروفي: اللام والكاف والنون',
    subtitle: 'نلاقي الحرف في أول الكلمة وفي وسطها وفي آخرها، بالصور.',
    rule: 'الحرف بنلاقيه في أول الكلمة (ليمون) أو في وسطها (عنب: النون في النص) أو في آخرها (سمك: الكاف في الآخر). ونقطة الجيم تحت الحرف.',
    grounding: `الحرف في أول الكلمة يعني أول صوت بنسمعه، زي ليمون: أول حرف لام.
الحرف في آخر الكلمة يعني آخر صوت، زي سمك: آخر حرف كاف.
الحرف في وسط الكلمة يعني بين أول الكلمة وآخرها، زي عنب: النون في النص.
نقطة حرف الجيم تحت جسم الحرف.
الأرنب بياكل العشب، والأسد والنمر والنمر بياكلوا لحمة.`,
    questions: [
      {
        id: 'k1',
        prompt: 'أي كلمة تبدأ بحرف اللام؟',
        options: [{ label: 'ليمون', emoji: '🍋' }, { label: 'قلم', emoji: '✏️' }, { label: 'حبل', emoji: '🪢' }],
        correct: 0,
        why: 'ليمون أول حرف فيها لام.'
      },
      {
        id: 'k2',
        prompt: 'أي كلمة تنتهي بحرف الكاف؟',
        options: [{ label: 'كتاب', emoji: '📕' }, { label: 'مكتب', emoji: '🪑' }, { label: 'سمك', emoji: '🐟' }],
        correct: 2,
        why: 'سمك آخر حرف فيها كاف.'
      },
      {
        id: 'k3',
        prompt: 'أين يقع حرف النون في كلمة «عنب»؟',
        options: [{ label: 'في أول الكلمة', emoji: '⬅️' }, { label: 'في وسط الكلمة', emoji: '↔️' }, { label: 'في آخر الكلمة', emoji: '➡️' }],
        correct: 1,
        why: 'النون في «عنب» بين العين والباء، يعني في الوسط.'
      },
      {
        id: 'k4',
        prompt: 'أي حرف نتعلم في هذا الدرس؟',
        options: [{ label: 'أ', emoji: '🅰️' }, { label: 'ب', emoji: '🅱️' }, { label: 'م', emoji: '🔠' }],
        correct: 0,
        why: 'الدرس مخصص لحرف الألف.'
      },
      {
        id: 'k5',
        prompt: 'أين نقطة حرف الجيم؟',
        options: [{ label: 'فوق الحرف', emoji: '⬆️' }, { label: 'أسفل الحرف', emoji: '⬇️' }, { label: 'لا توجد نقطة', emoji: '🚫' }],
        correct: 1,
        why: 'الجيم لها نقطة أسفل جسم الحرف.'
      },
      {
        id: 'k6',
        prompt: 'أي حيوان يتغذى غالبًا على العشب؟',
        options: [{ label: 'الأرنب', emoji: '🐰' }, { label: 'الأسد', emoji: '🦁' }, { label: 'النسر', emoji: '🦅' }],
        correct: 0,
        why: 'الأرنب يأكل العشب والخضار.'
      }
    ]
  }
];

export function getLesson(id: string): ShatterLesson | undefined {
  return SHATTER_LESSONS.find((lesson) => lesson.id === id);
}

export function lessonsForGrade(grade: string | null | undefined): ShatterLesson[] {
  const value = String(grade ?? '').trim();
  if (!value) return [];
  return SHATTER_LESSONS.filter((lesson) => lesson.grade === value);
}

export function toPublicLesson(lesson: ShatterLesson): PublicLesson {
  return {
    id: lesson.id,
    grade: lesson.grade,
    course: lesson.course,
    title: lesson.title,
    subtitle: lesson.subtitle,
    rule: lesson.rule,
    lessonHref: lesson.lessonHref,
    questions: lesson.questions.map((question) => ({
      id: question.id,
      prompt: question.prompt,
      options: question.options,
      reask: question.reask ? { prompt: question.reask.prompt, options: question.reask.options } : undefined
    }))
  };
}

export function shatterForPlatformLesson(platformLessonId: string | null | undefined): ShatterLesson | undefined {
  const id = String(platformLessonId ?? '').trim();
  if (!id) return undefined;
  return SHATTER_LESSONS.find((lesson) => lesson.platformLessonId === id);
}

export function gradeList(): string[] {
  return Array.from(new Set(SHATTER_LESSONS.map((lesson) => lesson.grade)));
}
