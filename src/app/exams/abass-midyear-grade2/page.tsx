import ExamRunner from '../abass-midyear/exam-runner';
import { getExam } from '../abass-midyear/exam-data';

export const metadata = {
  title: 'امتحان الفصل الدراسي الأول — الصف الثاني الابتدائي | ABASS ACADEMY',
};

export default function Grade2MidyearExam() {
  return <ExamRunner exam={getExam('grade2')} />;
}
