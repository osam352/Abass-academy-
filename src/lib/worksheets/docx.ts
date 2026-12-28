/**
 * تصدير ورقة العمل إلى Word (.docx) من غير أي مكتبة خارجية.
 * ملف الـdocx عبارة عن ZIP فيه XML، وبنستخدم fflate الموجود أصلًا في المشروع.
 * كل الفقرات عربية RTL ومحاذاة يمين، والفوتر بيتكرر في آخر كل صفحة برقم الصفحة.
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

type Run = { text?: string; bold?: boolean; size?: number; color?: string; tab?: boolean };

type ParaOpts = {
  align?: 'right' | 'center' | 'justify';
  spaceAfter?: number;
  spaceBefore?: number;
  keepNext?: boolean;
  keepLines?: boolean;
  tabsRight?: number;
};

function paragraph(runs: Run[], opts: ParaOpts = {}) {
  const jc = opts.align === 'center' ? '<w:jc w:val="center"/>' : opts.align === 'justify' ? '<w:jc w:val="both"/>' : '<w:jc w:val="right"/>';
  const keep = `${opts.keepNext ? '<w:keepNext/>' : ''}${opts.keepLines ? '<w:keepLines/>' : ''}`;
  const spacing = `<w:spacing w:before="${opts.spaceBefore ?? 0}" w:after="${opts.spaceAfter ?? 0}" w:line="288" w:lineRule="auto"/>`;
  const tabs = opts.tabsRight ? `<w:tabs><w:tab w:val="right" w:pos="${opts.tabsRight}"/></w:tabs>` : '';
  const body = runs
    .map((run) => {
      const props = [
        '<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>',
        run.bold ? '<w:b/><w:bCs/>' : '',
        run.color ? `<w:color w:val="${run.color}"/>` : '',
        run.size ? `<w:sz w:val="${run.size}"/><w:szCs w:val="${run.size}"/>` : '',
        '<w:rtl/>',
      ].join('');
      if (run.tab) return `<w:r><w:rPr>${props}</w:rPr><w:tab/></w:r>`;
      return `<w:r><w:rPr>${props}</w:rPr><w:t xml:space="preserve">${esc(run.text)}</w:t></w:r>`;
    })
    .join('');
  return `<w:p><w:pPr>${keep}${tabs}<w:bidi/>${spacing}${jc}</w:pPr>${body}</w:p>`;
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

const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
/** أرقام عربية-هندية: الأرقام اللاتينية في أول سطر RTL بتتنقل لآخر السطر وتبان غلط. */
const arDigits = (value: number | string) => String(value).replace(/\d/g, (digit) => AR_DIGITS[Number(digit)] ?? digit);

const ORDINALS = ['الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع','العاشر','الحادي عشر','الثاني عشر','الثالث عشر','الرابع عشر','الخامس عشر','السادس عشر','السابع عشر','الثامن عشر','التاسع عشر','العشرون'];

/** ترقيم السؤال بكلمة عربية بدل رقم في تشغيل منفصل: الترتيب البصري بيبقى واحد في Word وGoogle Docs وLibreOffice. */
const questionLabel = (index: number) => {
  const ordinal = ORDINALS[index];
  return ordinal ? `السؤال ${ordinal}` : `السؤال ${arDigits(index + 1)}`;
};

const marksLabel = (marks: number) => {
  if (marks === 1) return 'درجة';
  if (marks === 2) return 'درجتان';
  if (Number.isInteger(marks) && marks >= 3 && marks <= 10) return `${arDigits(marks)} درجات`;
  return `${arDigits(marks)} درجة`;
};

/** بعض الأسئلة بتيجي وفي نصها ترقيم مكتوب؛ بنشيله عشان مفيش ترقيم مكرر في الورقة. */
function stripLeadingNumber(prompt: string) {
  return String(prompt ?? '')
    .replace(/^\s*(?:\(?\s*(?:\d+|[\u0660-\u0669]+)\s*\)?)\s*[).\-–:]\s*/u, '')
    .trim();
}

function questionParagraphs(question: WorksheetQuestion, index: number, variant: DocxVariant) {
  const out: string[] = [];
  const prompt = stripLeadingNumber(question.prompt);
  // السؤال واختياراته متلاصقين: منع تقسيمهم بين صفحتين.
  // سطر واحد متصل: تقسيمه لتشغيلات منفصلة بيلخبط ترتيب علامات الترقيم في العرض.
  out.push(paragraph([
    { text: `${questionLabel(index)} (${marksLabel(question.marks)}): ${prompt}`, bold: true },
  ], { align: 'right', spaceAfter: 40, spaceBefore: 120, keepNext: true }));

  if (question.options.length) {
    question.options.forEach((option, optionIndex) => {
      out.push(paragraph([{ text: `${['أ', 'ب', 'ج', 'د', 'هـ', 'و'][optionIndex] ?? optionIndex + 1}) ${option}` }], {
        spaceAfter: 20,
        keepNext: true,
        keepLines: true,
      }));
    });
  }

  if (variant === 'key') {
    if (question.answer) {
      out.push(paragraph([{ text: `الإجابة: ${question.answer}`, bold: true, color: '1F7A3D' }], { spaceAfter: 20, keepLines: true }));
    }
    if (question.accepted.length > 1) {
      out.push(paragraph([{ text: `صيغ مقبولة: ${question.accepted.join(' / ')}`, size: 18, color: '444444' }], { spaceAfter: 20, keepLines: true }));
    }
    if (question.explanation) {
      out.push(paragraph([{ text: `التفسير: ${question.explanation}`, size: 18, color: '444444' }], { spaceAfter: 20, keepLines: true }));
    }
    if (question.sourceQuote) {
      out.push(paragraph([{ text: `دليل من المصدر: «${question.sourceQuote}»${question.sourceLocation ? ' — ' + question.sourceLocation : ''}`, size: 18, color: '7A5B00' }], { spaceAfter: 20, keepLines: true }));
    }
  } else {
    const lines = question.kind === 'mcq' || question.kind === 'true_false' ? 0 : Math.max(1, question.answerLines || 1);
    for (let line = 0; line < lines; line += 1) {
      out.push(paragraph([{ text: '…………………………………………………………………………', color: '999999' }], { spaceAfter: 20, keepLines: true }));
    }
  }
  return out.join('');
}

function headerParagraphs(worksheet: Worksheet, variant: DocxVariant) {
  const { meta, questions } = worksheet;
  const title = meta.title || `ورقة عمل — ${meta.lesson || meta.branch || meta.grade}`;
  return [
    paragraph([{ text: 'ABASS ACADEMY — أكاديمية عباس', bold: true, size: 32, color: '0F3D6E' }], { align: 'center', spaceAfter: 60 }),
    paragraph([{ text: title, bold: true, size: 28 }], { align: 'center', spaceAfter: 60 }),
    paragraph([{ text: `${meta.grade} — ${meta.subject} — ${meta.branch}`, size: 22 }], { align: 'center', spaceAfter: 40 }),
    paragraph([{ text: `المعلم: ${meta.teacherName}`, size: 22 }], { align: 'center', spaceAfter: 20 }),
    paragraph([{ text: meta.term, size: 20, color: '555555' }], { align: 'center', spaceAfter: 80 }),
    variant === 'key'
      ? paragraph([{ text: 'نموذج الإجابة — للمعلم فقط', bold: true, color: 'B00020', size: 24 }], { align: 'center', spaceAfter: 80 })
      : paragraph([{ text: 'اسم الطالب: …………………………………………', size: 22 }], { align: 'center', spaceAfter: 30 }) + paragraph([{ text: 'التاريخ: …………………………', size: 22 }], { align: 'center', spaceAfter: 80 }),
    paragraph([
      { text: `عدد الأسئلة: ${questions.length}`, size: 20, color: '555555' },
      { text: '     |     ', size: 20, color: '999999' },
      { text: `الدرجة الكلية: ${worksheet.settings.totalMarks}`, size: 20, color: '555555' },
      { text: '     |     ', size: 20, color: '999999' },
      { text: `الزمن: ${worksheet.settings.minutes} دقيقة`, size: 20, color: '555555' },
    ], { align: 'center', spaceAfter: 160 }),
  ].join('');
}

const FOOTER_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:bidi/><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:rtl/><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="16"/><w:szCs w:val="16"/><w:color w:val="777777"/></w:rPr><w:t xml:space="preserve">ABASS ACADEMY — إعداد: الأستاذ أسامة عباس — صفحة </w:t></w:r><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:t>1</w:t></w:r><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`;

const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:bidi="ar-EG"/><w:rtl/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:bidi/><w:jc w:val="right"/></w:pPr></w:pPrDefault></w:docDefaults></w:styles>`;

export function buildWorksheetDocx(worksheet: Worksheet, variant: DocxVariant): Uint8Array {
  const body = worksheet.questions.map((question, index) => questionParagraphs(question, index, variant)).join('');

  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${headerParagraphs(worksheet, variant)}${body}<w:sectPr><w:footerReference w:type="default" r:id="rId1"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1418" w:left="1134" w:header="709" w:footer="709" w:gutter="0"/><w:bidi/></w:sectPr></w:body></w:document>`;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;

  const documentRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;

  return zipSync({
    '[Content_Types].xml': strToU8(contentTypes),
    '_rels/.rels': strToU8(rootRels),
    'word/document.xml': strToU8(document),
    'word/_rels/document.xml.rels': strToU8(documentRels),
    'word/styles.xml': strToU8(STYLES_XML),
    'word/footer1.xml': strToU8(FOOTER_XML),
  });
}

export function docxFileName(worksheet: Worksheet, variant: DocxVariant) {
  const base = (worksheet.meta.title || worksheet.meta.lesson || 'ورقة-عمل').replace(/[\\/:*?"<>|]/g, '-').slice(0, 60);
  return `${variant === 'key' ? 'نموذج-الإجابة' : 'ورقة-الطالب'}-${base}.docx`;
}
