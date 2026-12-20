import fs from 'node:fs';
import { renderWorksheetPdf } from '@/lib/worksheets/pdf';
import type { Worksheet } from '@/lib/worksheets/types';
const sample: Worksheet = JSON.parse(fs.readFileSync('/tmp/ws-sample.json', 'utf8'));
(async () => {
  const student = await renderWorksheetPdf(sample, 'student', { watermark: 'عباس أكاديمي' });
  const key = await renderWorksheetPdf(sample, 'key', { watermark: sample.meta.teacherName });
  fs.writeFileSync('/tmp/ws-pdf/wm-student.pdf', student);
  fs.writeFileSync('/tmp/ws-pdf/wm-key.pdf', key);
  console.log('ok', student.byteLength, key.byteLength);
})();
