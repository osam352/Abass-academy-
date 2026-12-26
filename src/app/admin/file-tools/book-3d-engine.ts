'use client';

/**
 * محرك الكتاب التفاعلي 3D — منقول من النسخة الاستاتيكية (app.js) بنفس منطق التقليب.
 * كل عناصر الصفحة بتتاخد من المكوّن (refs)، ومفيش أي IDs عامة على الـdocument.
 * كل مستمع وكل مؤقت بيتسجّل هنا، والـcleanup بيشيلهم كلهم ويفضي الـDOM.
 */

export type BookModel = { name: string; pages: string[] };
export type BookData = { title: string; subtitle: string; models: BookModel[]; logo: string };

export type BookEls = {
  root: HTMLElement;
  book: HTMLElement;
  staticFace: HTMLElement;
  count: HTMLElement;
  chips: HTMLElement;
  reading: HTMLElement;
  stageWrap: HTMLElement;
  mode: HTMLButtonElement;
  viewer: HTMLElement;
  vimg: HTMLImageElement;
  vcount: HTMLElement;
  vstage: HTMLElement;
  next: HTMLButtonElement;
  prev: HTMLButtonElement;
  vclose: HTMLButtonElement;
};

type Page =
  | { kind: 'cover' }
  | { kind: 'index' }
  | { kind: 'end' }
  | { kind: 'content'; src: string; model: number; pageInModel: number };

/**
 * كل عدّادات الكتاب بأرقام لاتينية.
 * الأرقام الهندية في الخط المستخدم كانت بتطلع أشكال ملتبسة (٥ بتشبه ٠، و٣٥ بتتلخبط مع ٢٥)،
 * فبنستخدم أرقام لاتينية في كل مكان: الشريط العلوي والغلاف وصفحة النهاية والفهرس والعداد.
 */
function num(value: number): string {
  return String(value);
}

export function mountBook(els: BookEls, data: BookData): () => void {
  const NAMES = data.models.map((model) => model.name);
  const MODELS = data.models.length;
  const PER = data.models[0]?.pages.length ?? 0;

  const PAGES: Page[] = [{ kind: 'cover' }, { kind: 'index' }];
  data.models.forEach((model, modelIndex) => {
    model.pages.forEach((src, pageIndex) => {
      PAGES.push({ kind: 'content', src, model: modelIndex, pageInModel: pageIndex });
    });
  });
  PAGES.push({ kind: 'end' });

  const TOTAL = PAGES.length;
  const FIRST_OF_MODEL = NAMES.map((_, index) => 2 + index * PER);
  const CONTENT = PAGES.filter((page): page is Extract<Page, { kind: 'content' }> => page.kind === 'content');

  const { book, staticFace, count: countEl, chips, reading: readingEl, stageWrap, mode: modeBtn, viewer, vimg, vcount, vstage } = els;

  let index = 0;
  let flip: { from: number; to: number; dir: 'next' | 'prev' } | null = null;
  let busy = false;
  let leaf: HTMLElement | null = null;
  let angle = 0;
  let reading = false;

  // ---- lifecycle bookkeeping ------------------------------------------------
  const listeners: { target: EventTarget; type: string; handler: EventListener }[] = [];
  const timers: number[] = [];
  let disposed = false;

  function on(target: EventTarget, type: string, handler: EventListener) {
    target.addEventListener(type, handler);
    listeners.push({ target, type, handler });
  }

  function later(fn: () => void, ms: number) {
    const id = window.setTimeout(() => {
      if (!disposed) fn();
    }, ms);
    timers.push(id);
    return id;
  }

  // ---- pages ----------------------------------------------------------------
  function label(page: Extract<Page, { kind: 'content' }>): string {
    return NAMES[page.model] + ' · صفحة ' + num(page.pageInModel + 1);
  }

  function coverPage(isEnd: boolean): HTMLElement {
    const el = document.createElement('div');
    el.className = 'cover';
    el.innerHTML =
      (isEnd ? '' : '<div class="frame"></div>') +
      '<div class="logo-tile"><img src="' + data.logo + '" alt="عباس أكاديمي"></div>' +
      '<p class="teacher">الأستاذ أسامة عباس</p>' +
      '<p class="phone" dir="ltr">01100899055</p>' +
      '<div class="rules"><p class="kick">' + (isEnd ? 'نهاية النماذج' : 'نماذج استرشادية') + '</p>' +
      '<h2>' + (isEnd ? 'شكرًا' : data.title) + '</h2>' +
      '<p class="sub">' + (isEnd ? num(MODELS) + ' نماذج · ' + num(MODELS * PER) + ' صفحة' : data.subtitle) + '</p></div>' +
      '<div class="foot">' + (isEnd ? '<span>اسحب للخلف لمراجعة أي صفحة</span>'
        : '<span>' + num(MODELS) + ' نماذج · ' + num(MODELS * PER) + ' صفحة</span><span>اسحب لفتح الكتاب</span>') + '</div>';
    return el;
  }

  function indexPage(): HTMLElement {
    const el = document.createElement('div');
    el.className = 'idx';
    let html = '<h2>الفهرس</h2>';
    for (let i = 0; i < NAMES.length; i += 1) {
      html += '<button type="button" data-model="' + i + '"><span class="n">' + num(i + 1) + '</span>' +
        '<span class="nm">' + NAMES[i] + '</span><span class="go">' + num(PER) + ' صفحات</span></button>';
    }
    html += '<p class="note">اضغط على أي نموذج للانتقال إليه مباشرة.</p>';
    el.innerHTML = html;
    on(el, 'click', ((event: Event) => {
      const target = event.target as HTMLElement | null;
      const button = target?.closest?.('button[data-model]') as HTMLElement | null;
      if (button) jump(FIRST_OF_MODEL[Number(button.dataset.model)]);
    }) as EventListener);
    return el;
  }

  function contentPage(page: Extract<Page, { kind: 'content' }>, i: number): HTMLElement {
    if (Math.abs(i - index) > 1 && !(flip && (i === flip.from || i === flip.to))) {
      const placeholder = document.createElement('div');
      placeholder.className = 'paper';
      return placeholder;
    }
    const img = document.createElement('img');
    img.className = 'pg-img';
    img.src = page.src;
    img.alt = label(page);
    img.draggable = false;
    img.decoding = 'async';
    return img;
  }

  function pageEl(i: number): HTMLElement {
    const page = PAGES[i];
    if (page.kind === 'cover') return coverPage(false);
    if (page.kind === 'index') return indexPage();
    if (page.kind === 'end') return coverPage(true);
    return contentPage(page, i);
  }

  function paintStatic(i: number) {
    staticFace.innerHTML = '';
    staticFace.appendChild(pageEl(i));
  }

  function paintCount() {
    countEl.textContent = 'صفحة ' + num(index + 1) + ' من ' + num(TOTAL);
  }

  // ---- chips ----------------------------------------------------------------
  NAMES.forEach((name, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chip';
    button.textContent = name;
    on(button, 'click', () => jump(FIRST_OF_MODEL[i]));
    chips.appendChild(button);
  });

  // ---- flip -----------------------------------------------------------------
  function paint(a: number) {
    angle = a;
    if (!leaf) return;
    leaf.style.transform = 'rotateY(' + a + 'deg)';
    leaf.style.setProperty('--sh', (Math.sin((a * Math.PI) / 180) * 0.7).toFixed(3));
  }

  function buildLeaf(from: number, to: number, dir: 'next' | 'prev') {
    const nextLeaf = document.createElement('div');
    nextLeaf.className = 'leaf';
    const front = document.createElement('div');
    front.className = 'face front';
    front.appendChild(pageEl(dir === 'next' ? from : to));
    const frontShade = document.createElement('div');
    frontShade.className = 'shade';
    front.appendChild(frontShade);
    const back = document.createElement('div');
    back.className = 'face back';
    back.appendChild(pageEl(dir === 'next' ? to : from));
    const backShade = document.createElement('div');
    backShade.className = 'shade b';
    back.appendChild(backShade);
    nextLeaf.appendChild(front);
    nextLeaf.appendChild(back);
    nextLeaf.style.transform = 'rotateY(' + (dir === 'next' ? 0 : 180) + 'deg)';
    book.appendChild(nextLeaf);
    leaf = nextLeaf;
  }

  function clearLeaf() {
    if (leaf && leaf.parentNode) leaf.parentNode.removeChild(leaf);
    leaf = null;
  }

  function turn(dir: 'next' | 'prev') {
    if (busy) return;
    const to = dir === 'next' ? index + 1 : index - 1;
    if (to < 0 || to >= TOTAL) return;
    busy = true;
    flip = { from: index, to, dir };
    paintStatic(to);
    buildLeaf(flip.from, flip.to, dir);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (!leaf) return;
        leaf.style.transition = 'transform 320ms cubic-bezier(.2,.75,.3,1)';
        leaf.style.transform = 'rotateY(' + (dir === 'next' ? 180 : 0) + 'deg)';
        leaf.style.setProperty('--sh', '0');
      });
    });
    later(() => {
      index = to;
      flip = null;
      busy = false;
      clearLeaf();
      paintStatic(index);
      paintCount();
    }, 330);
  }

  function settle(commit: boolean, dir: 'next' | 'prev', to: number) {
    busy = true;
    if (leaf) {
      leaf.style.transition = 'transform 320ms cubic-bezier(.2,.75,.3,1)';
      leaf.style.transform = 'rotateY(' + (commit ? (dir === 'next' ? 180 : 0) : (dir === 'next' ? 0 : 180)) + 'deg)';
      leaf.style.setProperty('--sh', '0');
    }
    later(() => {
      if (commit) index = to;
      flip = null;
      busy = false;
      clearLeaf();
      paintStatic(index);
      paintCount();
    }, 330);
  }

  function jump(target: number) {
    if (busy || target < 0 || target >= TOTAL) return;
    flip = null;
    clearLeaf();
    index = target;
    paintStatic(index);
    paintCount();
  }

  // ---- gestures -------------------------------------------------------------
  let drag: { x: number; y: number; dir: 'next' | 'prev' | 'none' | null; to: number; w: number; moved: boolean } | null = null;

  on(book, 'pointerdown', ((event: PointerEvent) => {
    if (busy || reading) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    try {
      book.setPointerCapture(event.pointerId);
    } catch {
      /* optional */
    }
    drag = { x: event.clientX, y: event.clientY, dir: null, to: index, w: book.clientWidth || 320, moved: false };
  }) as EventListener);

  on(book, 'pointermove', ((event: PointerEvent) => {
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.dir) {
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy)) return;
      const dir: 'next' | 'prev' = dx > 0 ? 'next' : 'prev';
      const to = dir === 'next' ? index + 1 : index - 1;
      if (to < 0 || to >= TOTAL) {
        drag.dir = 'none';
        return;
      }
      drag.dir = dir;
      drag.to = to;
      drag.moved = true;
      flip = { from: index, to, dir };
      paintStatic(to);
      buildLeaf(flip.from, flip.to, dir);
      requestAnimationFrame(() => paint(dir === 'next' ? 0 : 180));
      return;
    }
    if (drag.dir === 'none') return;
    const progress = Math.min(1, Math.abs(dx) / drag.w);
    paint(drag.dir === 'next' ? progress * 180 : 180 - progress * 180);
  }) as EventListener);

  function endDrag(event: PointerEvent) {
    if (!drag) return;
    const current = drag;
    drag = null;
    if (!current.dir || current.dir === 'none') {
      if (!current.moved) tap(current.x, current.y);
      return;
    }
    const progress = current.dir === 'next' ? angle / 180 : (180 - angle) / 180;
    settle(progress > 0.28, current.dir, current.to);
  }

  on(book, 'pointerup', endDrag as EventListener);
  on(book, 'pointercancel', endDrag as EventListener);

  function tap(x: number, y: number) {
    const page = PAGES[index];
    if (page.kind === 'content') openViewer(CONTENT.indexOf(page));
    else if (page.kind === 'cover') turn('next');
    else if (page.kind === 'index') {
      const el = document.elementFromPoint(x, y) as HTMLElement | null;
      const button = el?.closest?.('button[data-model]') as HTMLElement | null;
      if (button) jump(FIRST_OF_MODEL[Number(button.dataset.model)]);
    }
  }

  on(els.next, 'click', () => turn('next'));
  on(els.prev, 'click', () => turn('prev'));

  on(document, 'keydown', ((event: KeyboardEvent) => {
    if (!viewer.hidden) {
      if (event.key === 'Escape') closeViewer();
      if (event.key === 'ArrowLeft') vgo(1);
      if (event.key === 'ArrowRight') vgo(-1);
      return;
    }
    if (event.key === 'ArrowLeft') turn('next');
    if (event.key === 'ArrowRight') turn('prev');
  }) as EventListener);

  // ---- reading mode ---------------------------------------------------------
  let readingBuilt = false;
  on(modeBtn, 'click', () => {
    reading = !reading;
    if (reading) {
      if (!readingBuilt) {
        CONTENT.forEach((page) => {
          const figure = document.createElement('figure');
          const img = document.createElement('img');
          img.src = page.src;
          img.alt = label(page);
          img.loading = 'lazy';
          img.decoding = 'async';
          const caption = document.createElement('figcaption');
          caption.textContent = label(page);
          figure.appendChild(img);
          figure.appendChild(caption);
          readingEl.appendChild(figure);
        });
        readingBuilt = true;
      }
      readingEl.hidden = false;
      stageWrap.hidden = true;
      els.root.classList.add('is-reading');
      modeBtn.textContent = 'رجوع للكتاب';
    } else {
      readingEl.hidden = true;
      stageWrap.hidden = false;
      els.root.classList.remove('is-reading');
      window.scrollTo(0, 0);
      modeBtn.textContent = 'وضع القراءة';
    }
  });

  // ---- viewer ---------------------------------------------------------------
  let vIndex = 0;
  let vScale = 1;
  let vx = 0;
  let vy = 0;
  const pointers: Record<number, { x: number; y: number }> = {};
  let startDist = 0;
  let startScale = 1;
  let startX = 0;
  let startY = 0;
  let moved = 0;
  let lastTap = 0;

  function applyV() {
    vimg.style.transform = 'translate(' + vx + 'px,' + vy + 'px) scale(' + vScale + ')';
  }

  function openViewer(i: number) {
    vIndex = i;
    vScale = 1;
    vx = 0;
    vy = 0;
    applyV();
    vimg.src = CONTENT[i].src;
    vimg.alt = label(CONTENT[i]);
    vcount.textContent = num(i + 1) + ' من ' + num(CONTENT.length);
    viewer.hidden = false;
  }

  function closeViewer() {
    viewer.hidden = true;
    vimg.removeAttribute('src');
  }

  on(els.vclose, 'click', closeViewer);

  function vgo(step: number) {
    const i = vIndex + step;
    if (i < 0 || i >= CONTENT.length) return;
    vIndex = i;
    vScale = 1;
    vx = 0;
    vy = 0;
    applyV();
    vimg.src = CONTENT[i].src;
    vimg.alt = label(CONTENT[i]);
    vcount.textContent = num(i + 1) + ' من ' + num(CONTENT.length);
  }

  function dist() {
    const keys = Object.keys(pointers);
    if (keys.length < 2) return 0;
    const a = pointers[Number(keys[0])];
    const b = pointers[Number(keys[1])];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  on(vstage, 'pointerdown', ((event: PointerEvent) => {
    pointers[event.pointerId] = { x: event.clientX, y: event.clientY };
    const count = Object.keys(pointers).length;
    if (count === 2) {
      startDist = dist();
      startScale = vScale;
    }
    if (count === 1) {
      startX = event.clientX;
      startY = event.clientY;
      moved = 0;
      const now = Date.now();
      if (now - lastTap < 300) {
        vScale = vScale > 1 ? 1 : 2.5;
        vx = 0;
        vy = 0;
        applyV();
        lastTap = 0;
      } else lastTap = now;
    }
    try {
      vstage.setPointerCapture(event.pointerId);
    } catch {
      /* optional */
    }
  }) as EventListener);

  on(vstage, 'pointermove', ((event: PointerEvent) => {
    if (!pointers[event.pointerId]) return;
    pointers[event.pointerId] = { x: event.clientX, y: event.clientY };
    const count = Object.keys(pointers).length;
    if (count >= 2) {
      const d = dist();
      if (startDist > 0) {
        vScale = Math.max(1, Math.min(4, (startScale * d) / startDist));
        applyV();
      }
      return;
    }
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    moved = Math.max(moved, Math.abs(dx));
    if (vScale > 1) {
      vx += event.movementX || 0;
      vy += event.movementY || 0;
      applyV();
    } else if (Math.abs(dx) > 6) {
      vimg.style.transform = 'translate(' + dx + 'px,0) scale(1)';
    }
    void dy;
  }) as EventListener);

  function vEnd(event: PointerEvent) {
    delete pointers[event.pointerId];
    const count = Object.keys(pointers).length;
    if (count > 0) return;
    if (vScale > 1) {
      applyV();
      return;
    }
    const dx = event.clientX - startX;
    if (Math.abs(dx) > 60) vgo(dx > 0 ? -1 : 1);
    else applyV();
  }

  on(vstage, 'pointerup', vEnd as EventListener);
  on(vstage, 'pointercancel', vEnd as EventListener);

  // ---- preload --------------------------------------------------------------
  function preload(i: number) {
    const page = PAGES[i];
    if (page && page.kind === 'content') {
      const img = new Image();
      img.src = page.src;
    }
  }

  // ---- init -----------------------------------------------------------------
  paintStatic(0);
  paintCount();
  preload(1);
  later(() => preload(2), 600);

  return function unmount() {
    disposed = true;
    listeners.forEach(({ target, type, handler }) => target.removeEventListener(type, handler));
    listeners.length = 0;
    timers.forEach((id) => window.clearTimeout(id));
    timers.length = 0;
    clearLeaf();
    staticFace.innerHTML = '';
    chips.innerHTML = '';
    readingEl.innerHTML = '';
    els.root.classList.remove('is-reading');
    viewer.hidden = true;
    vimg.removeAttribute('src');
  };
}
