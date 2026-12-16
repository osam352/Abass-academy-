"use client";

import Script from "next/script";
import { createElement } from "react";

export default function Lion3D() {
  return (
    <section className="overflow-hidden rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-orange-50 p-5 shadow-sm sm:p-8">
      <Script
        type="module"
        src="https://ajax.googleapis.com/ajax/libs/model-viewer/4.0.0/model-viewer.min.js"
        strategy="afterInteractive"
      />
      <div className="grid items-center gap-6 md:grid-cols-[1fr_1.1fr]">
        <div>
          <p className="text-sm font-black text-amber-700">مختبر المجسمات ثلاثية الأبعاد</p>
          <h2 className="mt-2 text-2xl font-black text-navy">أ ـ أَسَد 🦁</h2>
          <p className="mt-3 leading-8 text-navy/75">
            تعرّف على الأسد من جميع الجهات. اسحب المجسم لتدويره، واستخدم إصبعيك لتكبيره أو تصغيره.
          </p>
          <div className="mt-4 rounded-2xl bg-white/80 p-4 text-sm leading-7 text-navy">
            <p><strong>الحرف:</strong> الألف (أ)</p>
            <p><strong>الكلمة:</strong> أَسَد</p>
            <p><strong>المعلومة:</strong> الأسد حيوان من الثدييات، ويُعرف بلقب ملك الغابة.</p>
          </div>
          <p className="mt-3 text-xs text-navy/55">نموذج تجريبي تعليمي ثلاثي الأبعاد ضمن تطوير ABASS ACADEMY.</p>
        </div>
        <div className="overflow-hidden rounded-2xl border border-amber-100 bg-white">
          {createElement("model-viewer" as any, {
            src: "/models/lion.gltf",
            alt: "مجسم تعليمي ثلاثي الأبعاد لأسد",
            "camera-controls": true,
            "auto-rotate": true,
            "rotation-per-second": "18deg",
            "shadow-intensity": "1",
            "environment-image": "neutral",
            "exposure": "1",
            style: { width: "100%", height: "340px", background: "linear-gradient(145deg,#fff7e8,#eaf4fb)" },
          })}
          <div className="border-t border-amber-100 px-4 py-3 text-center text-sm font-bold text-navy">
            اسحب المجسم بإصبعك لاستكشافه 360°
          </div>
        </div>
      </div>
    </section>
  );
}
