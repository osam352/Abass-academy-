'use client';

export default function ReportPrintButton() {
  return <button type="button" onClick={() => window.print()} className="btn">طباعة التقرير / حفظ PDF</button>;
}
