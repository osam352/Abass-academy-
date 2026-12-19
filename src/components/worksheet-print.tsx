import { QUESTION_KINDS, WORKSHEET_TYPES, type Worksheet, type WorksheetQuestion } from '@/lib/worksheets/types';
import { ordinal } from '@/lib/worksheets/markdown';

const marksLabel = (value: number) => {
  const rounded = Math.round(value * 2) / 2;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
};

function answerLinesFor(question: WorksheetQuestion, worksheet: Worksheet): number {
  const mode = worksheet.settings.answerSpace;
  if (mode === 'none') return 0;
  if (mode === 'line') return 1;
  if (mode === 'lines') return 2;
  if (mode === 'box') return 0;
  if (question.answerLines > 0) return question.answerLines;
  if (question.kind === 'essay' || question.kind === 'application') return 5;
  if (question.kind === 'explain' || question.kind === 'correct' || question.kind === 'short_answer') return 2;
  return 0;
}

export default function WorksheetPrint({ worksheet, variant = 'student' }: { worksheet: Worksheet; variant?: 'student' | 'key' }) {
  const isKey = variant === 'key';
  const { meta, settings, questions } = worksheet;
  const total = questions.reduce((sum, question) => sum + question.marks, 0);
  return (
    <article className={`wsp-sheet${isKey ? ' wsp-key' : ''}`} dir="rtl">
      <header className="wsp-head">
        <div className="wsp-brand">
          <img src="/brand-logo.jpg" alt="شعار ABASS ACADEMY" />
          <div>
            <strong>ABASS ACADEMY</strong>
            <span>{meta.teacherName}</span>
          </div>
        </div>
        <div className="wsp-badge">{isKey ? 'نموذج الإجابة — للمعلم' : WORKSHEET_TYPES[settings.type]}</div>
      </header>

      <h1 className="wsp-title">{meta.title || `${WORKSHEET_TYPES[settings.type]} — ${meta.lesson || meta.branch}`}</h1>

      <div className="wsp-meta">
        <span><b>الصف:</b> {meta.grade}</span>
        <span><b>المادة:</b> {meta.subject} — {meta.branch}</span>
        <span><b>الدرس:</b> {meta.lesson || '—'}</span>
        <span><b>الزمن:</b> {settings.minutes} دقيقة</span>
        <span><b>الدرجة:</b> {marksLabel(total)}</span>
      </div>

      {isKey ? (
        <div className="wsp-keynote">هذا الملف نموذج إجابة للمعلم فقط — لا يُسلَّم للطالب.</div>
      ) : (
        <div className="wsp-student">
          <span>اسم الطالب: ......................................................</span>
          <span>الفصل: ....................</span>
          <span>التاريخ: ....... / ....... / ..............</span>
        </div>
      )}

      <div className="wsp-questions">
        {questions.map((question, index) => {
          const lines = isKey ? 0 : answerLinesFor(question, worksheet);
          const useBox = !isKey && worksheet.settings.answerSpace === 'box';
          return (
            <section className="wsp-q" key={question.id}>
              <div className="wsp-q-head">
                <span className="wsp-q-num">{ordinal(index)}</span>
                <span className="wsp-q-kind">{QUESTION_KINDS[question.kind] ?? 'سؤال'}</span>
                <span className="wsp-q-marks">{marksLabel(question.marks)} درجة</span>
              </div>
              <p className="wsp-q-text">{question.prompt}</p>
              {question.options.length > 0 && (
                <ul className="wsp-options">
                  {question.options.map((option, optionIndex) => (
                    <li key={optionIndex}>
                      <span className="wsp-opt-letter">{['أ', 'ب', 'ج', 'د', 'هـ'][optionIndex] ?? optionIndex + 1}</span>
                      <span>{option}</span>
                    </li>
                  ))}
                </ul>
              )}
              {lines > 0 && (
                <div className="wsp-lines">
                  {Array.from({ length: lines }).map((_, lineIndex) => <span key={lineIndex} />)}
                </div>
              )}
              {useBox && <div className="wsp-box" />}
              {isKey && (
                <div className="wsp-answer">
                  <p><b>الإجابة:</b> {question.answer}</p>
                  {question.accepted.length > 0 && question.kind !== 'mcq' && question.kind !== 'true_false' && <p className="wsp-accepted"><b>صيغ مقبولة:</b> {question.accepted.join(' / ')}</p>}
                  {question.explanation && <p><b>التفسير:</b> {question.explanation}</p>}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {isKey && (
        <table className="wsp-marks">
          <thead><tr><th>السؤال</th><th>النوع</th><th>الدرجة</th></tr></thead>
          <tbody>
            {questions.map((question, index) => (
              <tr key={question.id}><td>{ordinal(index)}</td><td>{QUESTION_KINDS[question.kind]}</td><td>{marksLabel(question.marks)}</td></tr>
            ))}
            <tr><td colSpan={2}><b>المجموع</b></td><td><b>{marksLabel(total)}</b></td></tr>
          </tbody>
        </table>
      )}

      <p className="wsp-end">{isKey ? 'نهاية نموذج الإجابة' : 'انتهت الورقة — بالتوفيق والنجاح'}</p>

      <footer className="wsp-footer">
        <span>ABASS ACADEMY — {meta.teacherName}</span>
        <span>{meta.grade} — {meta.subject} — {meta.lesson || meta.branch}</span>
      </footer>
    </article>
  );
}
