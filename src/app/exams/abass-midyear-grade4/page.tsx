import ExamRunner from '../abass-midyear/exam-runner';
import { getExam } from '../abass-midyear/exam-data';

export const metadata = {
  title: 'امتحان نصف العام — الصف الرابع الابتدائي | ABASS ACADEMY',
};

export default function Grade4MidyearExam() {
  return <ExamRunner exam={getExam('grade4')} />;
}
