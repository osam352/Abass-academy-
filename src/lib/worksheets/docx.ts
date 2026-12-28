/**
 * تصدير ورقة العمل إلى Word (.docx) من غير أي مكتبة خارجية.
 * ملف الـdocx عبارة عن ZIP فيه XML، وبنستخدم fflate الموجود أصلًا في المشروع.
 * كل الفقرات عربية RTL ومحاذاة يمين.
 */

import { strToU8, zipSync } from 'fflate';
import type { Worksheet, WorksheetQuestion } from './types';

export type DocxVariant = 'student' | 'key';

const esc = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');

type Run = { text: string; bold?: boolean; size?: number; color?: string };

function paragraph(runs: Run[], opts: { align?: 'right' | 'center' | 'justify'; spaceAfter?: number } = {}) {
  const jc = opts.align === 'center' ? '<w:jc w:val="center"/>' : opts.align === 'justify' ? '<w:jc w:val="both"/>' : '<w:jc w:val="right"/>';
  const body = runs
    .map((run) => {
      const props = [
        '<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>',
        '<w:rtl/>',
        run.bold ? '<w:b/><w:bCs/>' : '',
        run.size ? `<w:sz w:val="${run.size}"/><w:szCs w:val="${run.size}"/>` : '',
        run.color ? `<w:color w:val="${run.color}"/>` : '',
      ].join('');
      return `<w:r><w:rPr>${props}</w:rPr><w:t xml:space="preserve">${esc(run.text)}</w:t></w:r>`;
    })
    .join('');
  return `<w:p><w:pPr><w:bidi/>${jc}${opts.spaceAfter ? `<w:spacing w:after="${opts.spaceAfter}"/>` : ''}</w:pPr>${body}</w:p>`;
}

const kindLabel: Record<string, string> = {
  mcq: 'اختيار من متعدد',
  true_false: 'صح وخطأ',
  fill_blank: 'أكمل',
  correct: 'صوّب',
  explain: 'علّل',
  short_answer: 'إجابة قصيرة',
  essay: 'مقالي',
  application: 'تطبيقي',
};

function questionParagraphs(question: WorksheetQuestion, index: number, variant: DocxVariant) {
  const out: string[] = [];
  out.push(paragraph([
    { text: `${index + 1}) `, bold: true },
    { text: question.prompt, bold: true },
    { text: `  (${question.marks} درجة)`, size: 18, color: '666666' },
  ], { align: 'justify', spaceAfter: 60 }));

  if (question.options.length) {
    question.options.forEach((option, optionIndex) => {
      out.push(paragraph([{ text: `${['أ', 'ب', 'ج', 'د', 'هـ', 'و'][optionIndex] ?? optionIndex + 1}) ${option}` }], { spaceAfter: 20 }));
    });
  }

  if (variant === 'key') {
    if (question.answer) out.push(paragraph([{ text: `الإجابة: ${question.answer}`, bold: true, color: '1F7A3D' }], { spaceAfter: 20 }));
    if (question.accepted.length > 1) out.push(paragraph([{ text: `صيغ مقبولة: ${question.accepted.join(' / ')}`, size: 18, color: '444444' }], { spaceAfter: 20 }));
    if (question.explanation) out.push(paragraph([{ text: `التفسير: ${question.explanation}`, size: 18, color: '444444' }], { spaceAfter: 20 }));
    if (question.sourceQuote) {
      out.push(paragraph([{ text: `دليل من المصدر: «${question.sourceQuote}»${question.sourceLocation ? ' — ' + question.sourceLocation : ''}`, size: 18, color: '7A5B00' }], { spaceAfter: 20 }));
    }
  } else {
    const lines = question.kind === 'mcq' || question.kind === 'true_false' ? 0 : Math.max(1, question.answerLines || 1);
    for (let line = 0; line < lines; line += 1) out.push(paragraph([{ text: '…………………………………………………………………………' , color: '999999' }], { spaceAfter: 20 }));
  }
  return out.join('');
}

export function buildWorksheetDocx(worksheet: Worksheet, variant: DocxVariant): Uint8Array {
  const { meta, questions } = worksheet;
  const title = meta.title || `ورقة عمل — ${meta.lesson || meta.branch || meta.grade}`;
  const header = [
    paragraph([{ text: 'ABASS ACADEMY — أكاديمية عباس', bold: true, size: 32, color: '0F3D6E' }], { align: 'center', spaceAfter: 40 }),
    paragraph([{ text: title, bold: true, size: 28 }], { align: 'center', spaceAfter: 40 }),
    paragraph([{ text: `${meta.grade} — ${meta.subject} — ${meta.branch}` }], { align: 'center', spaceAfter: 40 }),
    paragraph([{ text: `المعلم: ${meta.teacherName}    |    ${meta.term}` }], { align: 'center', spaceAfter: 40 }),
    paragraph([{ text: variant === 'key' ? 'نموذج الإجابة — للمعلم فقط' : 'اسم الطالب: ………………………………    التاريخ: ………………' , bold: variant === 'key', color: variant === 'key' ? 'B00020' : undefined }], { spaceAfter: 60 }),
    paragraph([{ text: `عدد الأسئلة: ${questions.length}    |    الدرجة الكلية: ${worksheet.settings.totalMarks}    |    الزمن: ${worksheet.settings.minutes} دقيقة` , size: 18, color: '555555' }], { spaceAfter: 120 }),
  ].join('');

  const body = questions.map((question, index) => questionParagraphs(question, index, variant)).join('');
  const footer = paragraph([{ text: 'إعداد: الأستاذ أسامة عباس — ABASS ACADEMY', size: 16, color: '777777' }], { align: 'center' });

  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${header}${body}${footer}<w:sectPr><w:bidi/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>`;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`;

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;

  return zipSync({
    '[Content_Types].xml': strToU8(contentTypes),
    '_rels/.rels': strToU8(rels),
    'word/document.xml': strToU8(document),
  });
}

export function docxFileName(worksheet: Worksheet, variant: DocxVariant) {
  const base = (worksheet.meta.title || worksheet.meta.lesson || 'ورقة-عمل').replace(/[\\/:*?"<>|]/g, '-').slice(0, 60);
  return `${variant === 'key' ? 'نموذج-الإجابة' : 'ورقة-الطالب'}-${base}.docx`;
}
