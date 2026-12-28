import { GRADES } from '@/lib/ar';
import {
  BANK_BRANCHES,
  BANK_DIFFICULTIES,
  BANK_GRADING_MODES,
  BANK_STATUSES,
  BANK_TYPES,
  type BankQuestionInput,
} from '@/lib/question-bank/types';
import type { LessonOption } from '@/lib/question-bank/store';

type Props = {
  action: (fd: FormData) => Promise<void>;
  values: BankQuestionInput;
  lessons: LessonOption[];
  submitLabel: string;
  questionId?: string;
};

const TERMS = ['الترم الأول', 'الترم الثاني'];

export default function QuestionBankForm({ action, values, lessons, submitLabel, questionId }: Props) {
  return (
    <form action={action} className="card space-y-4">
      {questionId && <input type="hidden" name="question" value={questionId} />}
      <div className="grid gap-3 sm:grid-cols-3">
        <label><span className="label">الصف الدراسي</span>
          <select name="grade" defaultValue={values.grade} className="input" required>
            {GRADES.map((grade) => <option key={grade} value={grade}>{grade}</option>)}
          </select>
        </label>
        <label><span className="label">المادة</span>
          <input name="subject" defaultValue={values.subject} className="input" />
        </label>
        <label><span className="label">الفصل الدراسي</span>
          <select name="term" defaultValue={values.term} className="input">
            <option value="">غير محدد</option>
            {TERMS.map((term) => <option key={term} value={term}>{term}</option>)}
          </select>
        </label>
        <label><span className="label">الدرس</span>
          <select name="lesson_id" defaultValue={values.lesson_id ?? ''} className="input">
            <option value="">بدون ربط بدرس</option>
            {lessons.map((lesson) => (
              <option key={lesson.id} value={lesson.id}>{lesson.grade ? `${lesson.grade} — ` : ''}{lesson.title}</option>
            ))}
          </select>
        </label>
        <label><span className="label">عنوان الدرس أو الوحدة (يظهر في البحث)</span>
          <input name="lesson_title" defaultValue={values.lesson_title} className="input" />
        </label>
        <label><span className="label">الوحدة</span>
          <input name="unit_title" defaultValue={values.unit_title} className="input" placeholder="اسم الوحدة" />
        </label>
        <label><span className="label">فرع المادة</span>
          <select name="branch" defaultValue={values.branch} className="input">
            <option value="">غير محدد</option>
            {BANK_BRANCHES.map((branch) => <option key={branch} value={branch}>{branch}</option>)}
          </select>
        </label>
        <label><span className="label">نوع السؤال</span>
          <select name="type" defaultValue={values.type} className="input">
            {Object.entries(BANK_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label><span className="label">مستوى الصعوبة</span>
          <select name="difficulty" defaultValue={values.difficulty} className="input">
            {Object.entries(BANK_DIFFICULTIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label><span className="label">الدرجة</span>
          <input name="points" type="number" step="0.5" min="0.5" max="100" defaultValue={values.points} className="input" />
        </label>
        <label><span className="label">المهارة المستهدفة</span>
          <input name="skill" defaultValue={values.skill} className="input" placeholder="مثال: التمييز بين الهمزتين" />
        </label>
        <label><span className="label">حالة السؤال</span>
          <select name="status" defaultValue={values.status} className="input">
            {Object.entries(BANK_STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </div>

      <label className="block"><span className="label">نص السؤال</span>
        <textarea name="prompt" defaultValue={values.prompt} rows={3} className="input" required />
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="label">الاختيارات (كل اختيار في سطر — للاختيار من متعدد وصح/خطأ)</span>
          <textarea name="options" defaultValue={values.options.join('\n')} rows={5} className="input" />
        </label>
        <div className="space-y-3">
          <label className="block"><span className="label">رقم الإجابة الصحيحة (١ = أول اختيار)</span>
            <input name="correct_option_position" type="number" min="1" max="20" defaultValue={values.correct_option_position ?? ''} className="input" />
          </label>
          <label className="block"><span className="label">طريقة التصحيح</span>
            <select name="grading_mode" defaultValue={values.grading_mode ?? ''} className="input">
              <option value="">تلقائي حسب النوع</option>
              {Object.entries(BANK_GRADING_MODES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block"><span className="label">إجابات مقبولة (كل إجابة في سطر)</span>
          <textarea name="accepted_answers" defaultValue={values.accepted_answers.join('\n')} rows={3} className="input" />
        </label>
        <label className="block"><span className="label">كلمات مفتاحية</span>
          <textarea name="keywords" defaultValue={values.keywords.join('\n')} rows={3} className="input" />
        </label>
        <label className="block"><span className="label">عناصر مطلوبة (للتصحيح بالعناصر)</span>
          <textarea name="required_elements" defaultValue={values.required_elements.join('\n')} rows={3} className="input" />
        </label>
      </div>

      <label className="block"><span className="label">تفسير الإجابة (يظهر للطالب بعد التصحيح)</span>
        <textarea name="explanation" defaultValue={values.explanation} rows={2} className="input" />
      </label>

      <fieldset className="grid gap-3 rounded-xl border border-navy/10 p-3 sm:grid-cols-2">
        <legend className="px-2 text-sm font-extrabold text-navy">توثيق المصدر</legend>
        <label><span className="label">المصدر التعليمي</span>
          <input name="source_book" defaultValue={values.source_book} className="input" placeholder="كتاب الوزارة" />
        </label>
        <label><span className="label">الصفحة أو الوحدة</span>
          <input name="source_page" defaultValue={values.source_page} className="input" placeholder="صفحة ٤٢" />
        </label>
        <label className="sm:col-span-2"><span className="label">الاقتباس الحرفي من كتاب الوزارة (لو السؤال مبني عليه)</span>
          <textarea name="source_quote" defaultValue={values.source_quote} rows={2} className="input" />
        </label>
        <p className="text-xs text-slate-500 sm:col-span-2">الاقتباس بيتطابق آليًا مع نص الدرس. لو مش مطابق حرفيًا، السؤال بيتحفظ كغير موثّق ومينفعش يتعتمد.</p>
      </fieldset>

      <label className="block"><span className="label">ملاحظة المراجعة</span>
        <input name="review_note" defaultValue={values.review_note} className="input" />
      </label>

      <button className="btn">{submitLabel}</button>
    </form>
  );
}
