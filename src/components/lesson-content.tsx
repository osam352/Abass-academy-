"use client";

import { useState } from "react";

export type LessonSection = {
  id: string;
  title: string;
  content: string;
};

const STARTER_SECTIONS: LessonSection[] = [
  { id: "intro", title: "التمهيد والتهيئة", content: "" },
  { id: "objectives", title: "أهداف الدرس", content: "" },
  { id: "explanation", title: "الشرح التفصيلي", content: "" },
  { id: "examples", title: "الأمثلة والتطبيقات المحلولة", content: "" },
  { id: "practice", title: "التدريبات", content: "" },
  { id: "summary", title: "الملخص", content: "" },
  { id: "homework", title: "الواجب المنزلي", content: "" },
];

function normaliseSections(value: unknown): LessonSection[] {
  if (!Array.isArray(value)) return STARTER_SECTIONS;
  const cleaned = value
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    .map((item, index) => ({
      id: typeof item.id === "string" ? item.id : `section-${index + 1}`,
      title: typeof item.title === "string" ? item.title : "",
      content: typeof item.content === "string" ? item.content : "",
    }));
  return cleaned.length ? cleaned : STARTER_SECTIONS;
}

export function LessonSectionsEditor({ initialSections }: { initialSections?: unknown }) {
  const [sections, setSections] = useState<LessonSection[]>(() => normaliseSections(initialSections));

  function update(index: number, key: "title" | "content", value: string) {
    setSections((current) => current.map((section, i) => i === index ? { ...section, [key]: value } : section));
  }

  function addSection() {
    setSections((current) => [...current, {
      id: `section-${Date.now()}-${current.length}`,
      title: "",
      content: "",
    }]);
  }

  function removeSection(index: number) {
    setSections((current) => current.filter((_, i) => i !== index));
  }

  return (
    <div className="space-y-3" dir="rtl">
      <input type="hidden" name="content_sections" value={JSON.stringify(sections)} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="font-extrabold">أجزاء الدرس التفصيلية</h4>
          <p className="text-xs text-navy/60">اكتب محتوى كل جزء، ويمكنك إضافة أجزاء أو حذفها.</p>
        </div>
        <button type="button" onClick={addSection} className="btn-ghost">+ إضافة جزء</button>
      </div>
      {sections.map((section, index) => (
        <section key={section.id} className="space-y-2 rounded-xl border border-navy/10 bg-navy-50/50 p-3">
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-navy text-xs font-bold text-white">{index + 1}</span>
            <input
              value={section.title}
              onChange={(event) => update(index, "title", event.target.value)}
              placeholder="عنوان الجزء"
              aria-label={`عنوان الجزء ${index + 1}`}
              className="input font-bold"
              maxLength={120}
            />
            <button type="button" onClick={() => removeSection(index)} className="btn-ghost shrink-0 text-red-700" aria-label="حذف الجزء">حذف</button>
          </div>
          <textarea
            value={section.content}
            onChange={(event) => update(index, "content", event.target.value)}
            placeholder="اكتب الشرح والأمثلة والتفاصيل هنا..."
            aria-label={`محتوى الجزء ${index + 1}`}
            className="input min-h-28"
            rows={5}
            maxLength={20000}
          />
        </section>
      ))}
    </div>
  );
}

export function LessonSectionsDisplay({ sections }: { sections?: unknown }) {
  const items = normaliseSections(sections).filter((section) => section.title.trim() && section.content.trim());
  if (!items.length) return null;

  return (
    <div className="space-y-4" dir="rtl">
      <nav aria-label="محتويات الدرس" className="card space-y-3">
        <h2 className="font-extrabold text-navy">محتويات الدرس</h2>
        <ol className="grid gap-2 sm:grid-cols-2">
          {items.map((section, index) => (
            <li key={section.id || index}>
              <a
                href={`#lesson-section-${index + 1}`}
                className="block rounded-lg border border-navy/10 bg-white px-3 py-2 text-sm font-semibold text-navy transition hover:border-gold hover:bg-gold-50 focus:outline-none focus:ring-2 focus:ring-gold"
              >
                <span className="ml-2 text-gold">{index + 1}.</span>{section.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      {items.map((section, index) => (
        <section
          id={`lesson-section-${index + 1}`}
          key={section.id || index}
          className="card scroll-mt-4 border-r-4 border-r-gold"
        >
          <div className="mb-3 flex items-center gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-navy text-sm font-extrabold text-white">{index + 1}</span>
            <h2 className="text-lg font-extrabold leading-7 text-navy">{section.title}</h2>
          </div>
          <div className="whitespace-pre-line text-[15px] leading-8 text-navy/90">{section.content}</div>
        </section>
      ))}
    </div>
  );
}
