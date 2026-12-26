'use client';

import { useEffect, useRef } from 'react';
import { mountBook, type BookData } from './book-3d-engine';
import './book-3d.css';

const BOOK: BookData = {
  title: 'نماذج العربي',
  subtitle: 'الصف الثالث الإعدادي',
  logo: '/file-tools/book/brand/logo.webp',
  models: [1, 2, 3, 4, 5].map((model) => ({
    name: 'النموذج ' + ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس'][model - 1],
    pages: [1, 2, 3, 4, 5, 6, 7].map((page) => `/file-tools/book/pages/m${model}-p${page}.webp`),
  })),
};

export default function Book3d() {
  const rootRef = useRef<HTMLDivElement>(null);
  const bookRef = useRef<HTMLDivElement>(null);
  const staticFaceRef = useRef<HTMLDivElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);
  const chipsRef = useRef<HTMLElement>(null);
  const readingRef = useRef<HTMLElement>(null);
  const stageWrapRef = useRef<HTMLElement>(null);
  const modeRef = useRef<HTMLButtonElement>(null);
  const viewerRef = useRef<HTMLDivElement>(null);
  const vimgRef = useRef<HTMLImageElement>(null);
  const vcountRef = useRef<HTMLSpanElement>(null);
  const vstageRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const prevRef = useRef<HTMLButtonElement>(null);
  const vcloseRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const book = bookRef.current;
    const staticFace = staticFaceRef.current;
    const count = countRef.current;
    const chips = chipsRef.current;
    const reading = readingRef.current;
    const stageWrap = stageWrapRef.current;
    const mode = modeRef.current;
    const viewer = viewerRef.current;
    const vimg = vimgRef.current;
    const vcount = vcountRef.current;
    const vstage = vstageRef.current;
    const next = nextRef.current;
    const prev = prevRef.current;
    const vclose = vcloseRef.current;

    if (!root || !book || !staticFace || !count || !chips || !reading || !stageWrap || !mode) return undefined;
    if (!viewer || !vimg || !vcount || !vstage || !next || !prev || !vclose) return undefined;

    return mountBook(
      { root, book, staticFace, count, chips, reading, stageWrap, mode, viewer, vimg, vcount, vstage, next, prev, vclose },
      BOOK,
    );
  }, []);

  return (
    <section className="rounded-2xl border border-navy/10 bg-white p-4 shadow-sm sm:p-5">
      <h3 className="text-lg font-extrabold text-navy">الكتاب التفاعلي 3D</h3>
      <p className="mt-1 text-sm leading-6 text-slate-600">
        خمسة نماذج استرشادية في كتاب بيتقلب باللمس أو بالسحب. اسحب الصفحة لليمين أو الشمال، واضغط عليها للتكبير. كل الصفحات بتتحمّل من جهازك، مفيش أي رفع لأي سيرفر.
      </p>

      <div ref={rootRef} className="ft-book mt-4" dir="rtl">
        <header className="top">
          <span className="top-logo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/file-tools/book/brand/logo.webp" alt="عباس أكاديمي" />
          </span>
          <div className="top-text">
            <h1>نماذج العربي</h1>
            <p>الصف الثالث الإعدادي · 5 نماذج · 35 صفحة</p>
          </div>
        </header>

        <nav ref={chipsRef} className="chips" aria-label="فهرس النماذج" />

        <main ref={stageWrapRef} className="stage-wrap">
          <div className="stage">
            <div ref={bookRef} className="book" aria-label="كتاب تفاعلي">
              <div ref={staticFaceRef} className="face static" />
            </div>
          </div>

          <div className="bar">
            <button ref={prevRef} type="button" className="btn">
              السابق
            </button>
            <span ref={countRef} className="count">
              صفحة 1 من 38
            </span>
            <button ref={nextRef} type="button" className="btn">
              التالي
            </button>
          </div>
          <p className="hint">اسحب الصفحة لليمين للتقليب · اضغط عليها للتكبير</p>
          <button ref={modeRef} type="button" className="btn wide">
            وضع القراءة
          </button>
        </main>

        <main ref={readingRef} className="reading" hidden />

        <footer className="foot">عباس أكاديمي · <span dir="ltr">01100899055</span></footer>

        <div ref={viewerRef} className="viewer" hidden>
          <button ref={vcloseRef} type="button" className="v-close" aria-label="إغلاق">
            ✕
          </button>
          <div ref={vstageRef} className="v-stage">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img ref={vimgRef} alt="" />
          </div>
          <div className="v-bar">
            <span ref={vcountRef} />
            <span className="v-hint">اسحب للتنقل · باعد بإصبعيك للتكبير</span>
          </div>
        </div>
      </div>
    </section>
  );
}
