import type { Ratio, Scene, SceneType, Storyboard, VideoStyle } from "./types";

export const SIZES: Record<Ratio, { w: number; h: number }> = {
  "16:9": { w: 1920, h: 1080 },
  "9:16": { w: 1080, h: 1920 },
};

export const STYLE_LABEL: Record<VideoStyle, string> = { cinematic: "سينمائي", blackboard: "سبورة ذكية", story: "قصة تعليمية" };
export const STYLE_HINT: Record<VideoStyle, string> = { cinematic: "هوك ومؤثرات بصرية", blackboard: "قواعد وإعراب", story: "سرد ومواقف" };
export const TYPE_LABEL: Record<SceneType, string> = {
  capsule: "بطاقة زجاجية",
  kinetic: "عنوان حركي",
  cards: "أمثلة",
  compare: "مقارنة",
  device: "واجهة تفاعلية",
};
export const SCENE_TYPES: SceneType[] = ["capsule", "kinetic", "cards", "compare", "device"];

export function newId(): string {
  return Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

export function totalDuration(scenes: Scene[]): number {
  return scenes.reduce((sum, s) => sum + Math.max(0.5, s.duration), 0);
}

/** موضع الزمن داخل المشاهد: المشهد الحالي + الزمن المحلي داخله. */
export function locate(scenes: Scene[], time: number): { index: number; local: number; duration: number } {
  let acc = 0;
  for (let i = 0; i < scenes.length; i++) {
    const d = Math.max(0.5, scenes[i].duration);
    if (time < acc + d || i === scenes.length - 1) return { index: i, local: clamp(time - acc, 0, d), duration: d };
    acc += d;
  }
  return { index: 0, local: 0, duration: 1 };
}

/** «أ ← ب» أو «أ | ب» → طرفان، وإلا طرف واحد. */
export function splitPair(item: string): [string, string | null] {
  const parts = String(item).split(/←|->|=>|\||=/);
  if (parts.length < 2) return [String(item).trim(), null];
  return [parts[0].trim(), parts.slice(1).join(" ").trim()];
}

type Palette = {
  bg: [string, string, string];
  accent: string;
  accentSoft: string;
  ink: string;
  inkSoft: string;
  panel: string;
  panelStroke: string;
  shadow: string;
};

const PALETTES: Record<VideoStyle, Palette> = {
  cinematic: {
    bg: ["#1a0130", "#3a1160", "#0c0018"],
    accent: "#f2aaf0",
    accentSoft: "#c995ff",
    ink: "#ffffff",
    inkSoft: "#e9d7ff",
    panel: "rgba(242,170,240,.13)",
    panelStroke: "rgba(238,214,255,.55)",
    shadow: "rgba(210,150,255,.38)",
  },
  blackboard: {
    bg: ["#0f2b24", "#14463a", "#071c17"],
    accent: "#ffe9a8",
    accentSoft: "#bfe8cf",
    ink: "#f7fbf1",
    inkSoft: "#d8ebda",
    panel: "rgba(255,255,255,.05)",
    panelStroke: "rgba(255,255,255,.38)",
    shadow: "rgba(0,0,0,.45)",
  },
  story: {
    bg: ["#fdf7e9", "#f7e9cb", "#eed8b0"],
    accent: "#b4531f",
    accentSoft: "#8c3d12",
    ink: "#2f2115",
    inkSoft: "#5c4732",
    panel: "rgba(255,255,255,.75)",
    panelStroke: "rgba(140,90,40,.35)",
    shadow: "rgba(120,80,30,.22)",
  },
};

const FONT_STACK = '"Segoe UI", "Noto Naskh Arabic", "Times New Roman", Arial, sans-serif';

function setFont(ctx: CanvasRenderingContext2D, size: number, weight = 700) {
  ctx.font = `${weight} ${Math.round(size)}px ${FONT_STACK}`;
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = String(text ?? "").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? line + " " + word : word;
    if (line && ctx.measureText(test).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawParagraph(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  maxLines: number,
  size: number,
  color: string,
  lineHeight = 1.5,
  weight = 500,
): number {
  setFont(ctx, size, weight);
  ctx.fillStyle = color;
  const lines = wrapLines(ctx, text, maxWidth).slice(0, maxLines);
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * size * lineHeight));
  return lines.length * size * lineHeight;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, radius);
  else {
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }
}

/* ============================ الخلفيات ============================ */

function drawBackground(ctx: CanvasRenderingContext2D, style: VideoStyle, w: number, h: number, t: number, p: Palette) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, p.bg[0]);
  g.addColorStop(0.55, p.bg[1]);
  g.addColorStop(1, p.bg[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  if (style === "cinematic") {
    const halo = ctx.createRadialGradient(w * 0.5, h * 0.42, 10, w * 0.5, h * 0.42, Math.max(w, h) * 0.7);
    halo.addColorStop(0, "rgba(165,80,220,.35)");
    halo.addColorStop(1, "rgba(165,80,220,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);
    for (let n = 0; n < 3; n++) {
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, Math.min(w, h) * (0.26 + n * 0.06) + Math.sin(t * 0.9 + n) * 10, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(220,175,255,${0.14 - n * 0.035})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    for (let i = 0; i < 26; i++) {
      const px = ((i * 733) % 100) / 100 * w;
      const py = ((i * 389) % 100) / 100 * h;
      const drift = Math.sin(t * 0.7 + i) * 12;
      ctx.beginPath();
      ctx.arc(px + drift, py - ((t * 18 + i * 37) % h), 2 + (i % 3), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,220,255,${0.05 + (i % 4) * 0.02})`;
      ctx.fill();
    }
  }

  if (style === "blackboard") {
    const wood = Math.max(16, Math.min(w, h) * 0.028);
    const woodGrad = ctx.createLinearGradient(0, 0, w, 0);
    woodGrad.addColorStop(0, "#5a3418");
    woodGrad.addColorStop(0.5, "#7a4a22");
    woodGrad.addColorStop(1, "#4a2a12");
    ctx.fillStyle = woodGrad;
    ctx.fillRect(0, 0, w, wood);
    ctx.fillRect(0, h - wood, w, wood);
    ctx.fillRect(0, 0, wood, h);
    ctx.fillRect(w - wood, 0, wood, h);
    for (let i = 0; i < 40; i++) {
      const px = ((i * 617) % 100) / 100 * w;
      const py = ((i * 271) % 100) / 100 * h;
      ctx.beginPath();
      ctx.arc(px, py, 1 + (i % 3), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${0.02 + (i % 3) * 0.012})`;
      ctx.fill();
    }
  }

  if (style === "story") {
    ctx.strokeStyle = "rgba(150,110,60,.16)";
    ctx.lineWidth = 2;
    for (let y = h * 0.12; y < h * 0.92; y += Math.max(46, h * 0.055)) {
      ctx.beginPath();
      ctx.moveTo(w * 0.06, y);
      ctx.lineTo(w * 0.94, y);
      ctx.stroke();
    }
    const vignette = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.3, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
    vignette.addColorStop(0, "rgba(255,255,255,0)");
    vignette.addColorStop(1, "rgba(120,80,30,.18)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
    ctx.beginPath();
    ctx.arc(w * 0.88, h * 0.12, Math.min(w, h) * 0.06, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(180,83,31,.12)";
    ctx.fill();
  }
}

/* ============================ أنواع المشاهد ============================ */

type DrawCtx = {
  ctx: CanvasRenderingContext2D;
  box: { x: number; y: number; w: number; h: number };
  scene: Scene;
  t: number;       // 0..1 داخل المشهد
  p: Palette;
  s: number;       // معامل المقاس
  style: VideoStyle;
};

function drawCapsule({ ctx, box, scene, t, p, s, style }: DrawCtx) {
  const vertical = box.h > box.w;
  const scale = vertical ? 1.16 : 1;
  const pad = 54 * s;
  const innerW = box.w - pad * 2;
  const titleSize = 66 * s * scale;
  const bodySize = 32 * s * scale;

  setFont(ctx, titleSize, 800);
  const titleLines = wrapLines(ctx, scene.title || " ", innerW - 20 * s).slice(0, 3);
  setFont(ctx, bodySize, 500);
  const bodyLines = scene.text ? wrapLines(ctx, scene.text, innerW - 30 * s).slice(0, 3) : [];
  const iconBlock = scene.icon ? 78 * s : 0;
  const needed = pad + iconBlock + titleLines.length * titleSize * 1.22 + (bodyLines.length ? 26 * s + bodyLines.length * bodySize * 1.5 : 0) + pad;
  const panelH = Math.min(box.h, needed);
  const panelY = box.y + (box.h - panelH) / 2;

  ctx.save();
  ctx.shadowColor = p.shadow;
  ctx.shadowBlur = 42 * s;
  ctx.fillStyle = p.panel;
  ctx.strokeStyle = p.panelStroke;
  ctx.lineWidth = 2 * s;
  roundRect(ctx, box.x, panelY, box.w, panelH, 34 * s);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  const cx = box.x + box.w / 2;
  let cursor = panelY + pad;
  if (scene.icon) {
    setFont(ctx, 54 * s * scale, 400);
    ctx.fillStyle = p.accent;
    ctx.fillText(scene.icon, cx, cursor + 44 * s);
    cursor += iconBlock;
  }
  setFont(ctx, titleSize, 800);
  ctx.fillStyle = p.ink;
  titleLines.forEach((line, i) => {
    ctx.fillText(line, cx, cursor + titleSize * 0.92 + i * titleSize * 1.22, innerW);
  });
  cursor += titleLines.length * titleSize * 1.22;

  if (style === "blackboard") {
    ctx.beginPath();
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 3 * s;
    const w = innerW * 0.7 * easeOut(t * 2);
    ctx.moveTo(cx + w / 2, cursor + 10 * s);
    ctx.lineTo(cx - w / 2, cursor + 10 * s);
    ctx.stroke();
    cursor += 22 * s;
  } else {
    cursor += 6 * s;
  }

  if (bodyLines.length) {
    setFont(ctx, bodySize, 500);
    ctx.fillStyle = p.inkSoft;
    bodyLines.forEach((line, i) => ctx.fillText(line, cx, cursor + bodySize + i * bodySize * 1.5, innerW - 10 * s));
  }
}

function drawKinetic({ ctx, box, scene, t, p, s }: DrawCtx) {
  const words = String(scene.title || "").split(/\s+/).filter(Boolean);
  const size = 96 * s;
  setFont(ctx, size, 900);
  const lines = wrapLines(ctx, words.join(" "), box.w);
  const lineH = size * 1.16;
  const startY = box.y + box.h * 0.34 - ((lines.length - 1) * lineH) / 2;
  let wordIndex = 0;
  ctx.fillStyle = p.ink;
  lines.forEach((line, li) => {
    const lineWords = line.split(" ");
    const widths = lineWords.map((w) => ctx.measureText(w + " ").width);
    const total = widths.reduce((a, b) => a + b, 0);
    let x = box.x + box.w / 2 + total / 2;
    lineWords.forEach((word, wi) => {
      const appear = clamp((t - (wordIndex * 0.055)) * 6, 0, 1);
      const shift = (1 - easeOut(appear)) * 26 * s;
      x -= widths[wi];
      ctx.save();
      ctx.globalAlpha = appear;
      ctx.fillText(word, x + widths[wi] / 2, startY + li * lineH + shift);
      ctx.restore();
      wordIndex++;
    });
  });

  const barW = box.w * 0.42 * easeOut((t - 0.15) * 1.6);
  ctx.fillStyle = p.accent;
  roundRect(ctx, box.x + box.w / 2 - barW / 2, startY + lines.length * lineH + 6 * s, barW, 6 * s, 3 * s);
  ctx.fill();

  drawParagraph(ctx, scene.text, box.x + box.w / 2, startY + lines.length * lineH + 74 * s, box.w * 0.86, 3, 34 * s, p.inkSoft, 1.55, 500);
}

function drawCards({ ctx, box, scene, t, p, s }: DrawCtx) {
  setFont(ctx, 40 * s, 800);
  ctx.fillStyle = p.accent;
  ctx.fillText(scene.title || "أمثلة", box.x + box.w / 2, box.y + 34 * s);

  const items = (scene.items.length ? scene.items : [scene.text]).slice(0, 3);
  const vertical = box.h > box.w;
  const count = items.length;
  const gap = 20 * s;
  const cardW = vertical ? box.w : (box.w - gap * (count - 1)) / count;
  const cardH = vertical ? Math.min(120 * s, (box.h - 70 * s - gap * (count - 1)) / count) : Math.min(box.h - 90 * s, 210 * s);
  items.forEach((item, i) => {
    const appear = clamp((t - i * 0.12) * 3.4, 0, 1);
    const dx = (1 - easeOut(appear)) * (i % 2 ? 46 : -46) * s;
    const x = vertical ? box.x : box.x + (count - 1 - i) * (cardW + gap);
    const y = vertical ? box.y + 62 * s + i * (cardH + gap) : box.y + 74 * s;
    ctx.save();
    ctx.globalAlpha = appear;
    ctx.shadowColor = p.shadow;
    ctx.shadowBlur = 26 * s;
    ctx.fillStyle = p.panel;
    ctx.strokeStyle = p.panelStroke;
    ctx.lineWidth = 1.6 * s;
    roundRect(ctx, x + dx, y, cardW, cardH, 22 * s);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const [left, right] = splitPair(item);
    const cx = x + dx + cardW / 2;
    if (right) {
      setFont(ctx, 34 * s, 700);
      ctx.fillStyle = p.inkSoft;
      ctx.fillText(left, cx, y + cardH * 0.38, cardW - 30 * s);
      setFont(ctx, 30 * s, 400);
      ctx.fillStyle = p.accent;
      ctx.fillText("←", cx, y + cardH * 0.58);
      setFont(ctx, 40 * s, 800);
      ctx.fillStyle = p.ink;
      ctx.fillText(right, cx, y + cardH * 0.84, cardW - 30 * s);
    } else {
      setFont(ctx, 34 * s, 700);
      ctx.fillStyle = p.ink;
      const lines = wrapLines(ctx, left, cardW - 40 * s).slice(0, 3);
      lines.forEach((line, li) => ctx.fillText(line, cx, y + cardH * 0.42 + li * 40 * s));
    }
  });

  if (scene.text && scene.items.length) {
    drawParagraph(ctx, scene.text, box.x + box.w / 2, box.y + box.h - 18 * s, box.w * 0.9, 2, 26 * s, p.inkSoft, 1.4, 500);
  }
}

function drawCompare({ ctx, box, scene, t, p, s }: DrawCtx) {
  setFont(ctx, 38 * s, 800);
  ctx.fillStyle = p.accent;
  ctx.fillText(scene.title || "مقارنة", box.x + box.w / 2, box.y + 4 * s);

  const pairs = (scene.items.length ? scene.items : ["|"]).slice(0, 4).map(splitPair);
  const headers = [scene.headers?.[0] || "الأصل", scene.headers?.[1] || "الصيغة"];
  const colW = box.w / 2 - 18 * s;
  const top = box.y + 112 * s;
  const rowH = Math.min(92 * s, (box.h - 122 * s) / Math.max(1, pairs.length));
  // العمود الأول على اليمين لأن القراءة عربية
  const cols = [box.x + box.w / 2 + 18 * s, box.x];
  headers.forEach((head, i) => {
    ctx.save();
    ctx.globalAlpha = clamp(t * 4, 0, 1);
    ctx.fillStyle = p.panel;
    ctx.strokeStyle = p.panelStroke;
    ctx.lineWidth = 1.5 * s;
    roundRect(ctx, cols[i], top - 46 * s, colW, 44 * s, 14 * s);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    setFont(ctx, 26 * s, 800);
    ctx.fillStyle = p.accent;
    ctx.fillText(head, cols[i] + colW / 2, top - 16 * s);
  });
  pairs.forEach(([left, right], i) => {
    const appear = clamp((t - 0.1 - i * 0.08) * 3.6, 0, 1);
    ctx.save();
    ctx.globalAlpha = appear;
    ctx.fillStyle = p.ink;
    setFont(ctx, 44 * s, 800);
    ctx.fillText(left, cols[0] + colW / 2, top + rowH * (i + 0.7), colW - 20 * s);
    ctx.fillStyle = p.accent;
    ctx.fillText(right || "", cols[1] + colW / 2, top + rowH * (i + 0.7), colW - 20 * s);
    ctx.strokeStyle = p.panelStroke;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(box.x, top + rowH * (i + 1));
    ctx.lineTo(box.x + box.w, top + rowH * (i + 1));
    ctx.stroke();
    ctx.restore();
  });
}

function drawDevice({ ctx, box, scene, t, p, s }: DrawCtx) {
  const deviceW = Math.min(box.w * (box.h > box.w ? 0.82 : 0.42), 460 * s);
  const deviceH = Math.min(box.h * (box.h > box.w ? 0.78 : 0.98), 760 * s);
  const dx = box.x + (box.w - deviceW) / 2;
  const dy = box.y + (box.h - deviceH) / 2;
  ctx.save();
  ctx.shadowColor = p.shadow;
  ctx.shadowBlur = 40 * s;
  ctx.fillStyle = p.panel;
  ctx.strokeStyle = p.panelStroke;
  ctx.lineWidth = 3 * s;
  roundRect(ctx, dx, dy, deviceW, deviceH, 42 * s);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  const pad = 26 * s;
  const frameCx = dx + deviceW / 2;
  // نوتش أعلى الجهاز
  ctx.fillStyle = "rgba(0,0,0,.35)";
  roundRect(ctx, frameCx - 46 * s, dy + 14 * s, 92 * s, 12 * s, 6 * s);
  ctx.fill();

  ctx.textAlign = "right";
  setFont(ctx, 22 * s, 700);
  ctx.fillStyle = p.accent;
  ctx.fillText("سؤال تفاعلي", dx + deviceW - pad, dy + 58 * s);
  ctx.textAlign = "center";

  setFont(ctx, 34 * s, 800);
  ctx.fillStyle = p.ink;
  const qLines = wrapLines(ctx, scene.title || scene.text, deviceW - pad * 2).slice(0, 3);
  qLines.forEach((line, i) => ctx.fillText(line, frameCx, dy + 112 * s + i * 44 * s));

  const opts = (scene.items.length ? scene.items : []).slice(0, 3);
  const optTop = dy + 112 * s + qLines.length * 44 * s + 22 * s;
  const optH = Math.min(88 * s, (deviceH - (optTop - dy) - pad) / Math.max(1, opts.length) - 12 * s);
  const revealAt = 0.35;
  opts.forEach((opt, i) => {
    const isRight = /✓|صح|صحيحة/.test(opt);
    const label = opt.replace(/✓|صح|صحيحة/g, "").trim();
    const show = isRight ? t > revealAt : true;
    const y = optTop + i * (optH + 12 * s);
    ctx.save();
    ctx.globalAlpha = show ? 1 : 0.85;
    ctx.fillStyle = isRight && t > revealAt + 0.15 ? "rgba(80,220,140,.28)" : p.panel;
    ctx.strokeStyle = isRight && t > revealAt + 0.15 ? "rgba(120,255,180,.75)" : p.panelStroke;
    ctx.lineWidth = 2 * s;
    roundRect(ctx, dx + pad, y, deviceW - pad * 2, optH, 18 * s);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    setFont(ctx, 30 * s, 700);
    ctx.fillStyle = p.ink;
    ctx.fillText(label, frameCx, y + optH * 0.66, deviceW - pad * 3);
  });

  // مؤشر سفلي
  ctx.fillStyle = p.panelStroke;
  roundRect(ctx, frameCx - 40 * s, dy + deviceH - 20 * s, 80 * s, 5 * s, 3 * s);
  ctx.fill();

  if (scene.text && scene.title && box.h - deviceH > 70 * s) {
    setFont(ctx, 26 * s, 500);
    ctx.fillStyle = p.inkSoft;
    ctx.fillText(scene.text, box.x + box.w / 2, box.y + box.h - 2 * s, box.w);
  }
}

/* ============================ الإطار الكامل ============================ */

export type FrameOptions = {
  scene: Scene;
  style: VideoStyle;
  ratio: Ratio;
  local: number;
  duration: number;
  index: number;
  total: number;
  filmTitle: string;
  elapsed: number;
  filmDuration: number;
  brand?: string;
  /** المشهد السابق، لانتقال ناعم من غير فلاش أسود بين المشاهد. */
  previous?: Scene;
};

export function drawFrame(ctx: CanvasRenderingContext2D, o: FrameOptions) {
  const { w, h } = SIZES[o.ratio];
  const p = PALETTES[o.style];
  const s = Math.min(w, h) / 1080;
  const t = o.duration > 0 ? clamp(o.local / o.duration, 0, 1) : 0;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.direction = "rtl";
  drawBackground(ctx, o.style, w, h, o.elapsed, p);

  // انتقالات الدخول والخروج
  const enter = easeOut(clamp(o.local / 0.45, 0, 1));
  // مفيش تلاشي قبل القطع: المشهد يفضل ظاهر بالكامل لحد آخر لحظة، والتسليم بيحصل بالانتقال فوق المشهد اللي بعده
  const exit = 1;
  const alpha = enter;

  const box = h > w
    ? { x: w * 0.07, y: h * 0.25, w: w * 0.86, h: h * 0.42 }
    : { x: w * 0.14, y: h * 0.27, w: w * 0.72, h: h * 0.46 };

  const drawScene = (scene: Scene, sceneT: number, sceneAlpha: number, transform: (c: CanvasRenderingContext2D) => void) => {
    ctx.save();
    ctx.globalAlpha = sceneAlpha;
    transform(ctx);
    const drawCtx: DrawCtx = { ctx, box, scene, t: sceneT, p, s, style: o.style };
    if (scene.type === "kinetic") drawKinetic(drawCtx);
    else if (scene.type === "cards") drawCards(drawCtx);
    else if (scene.type === "compare") drawCompare(drawCtx);
    else if (scene.type === "device") drawDevice(drawCtx);
    else drawCapsule(drawCtx);
    ctx.restore();
  };

  // المشهد السابق يفضل ظاهر تحت المشهد الجديد وقت الانتقال (مفيش لحظة شاشة فاضية)
  if (o.previous && o.local < 0.28) {
    drawScene(o.previous, 1, 1 - clamp(o.local / 0.22, 0, 1), () => {});
  }

  drawScene(o.scene, t, alpha, (c) => {
    if (o.style === "cinematic") {
      const scale = 0.94 + 0.06 * enter + 0.04 * (1 - exit);
      c.translate(w / 2, h / 2);
      c.scale(scale, scale);
      c.translate(-w / 2, -h / 2);
    } else if (o.style === "blackboard") {
      c.translate((1 - enter) * 90 - (1 - exit) * 90, 0);
    } else {
      c.translate(0, (1 - enter) * 34);
      c.transform(1, 0, (1 - enter) * -0.08, 1, 0, 0);
    }
  });

  // الهوية أعلى الشاشة
  setFont(ctx, 24 * s, 800);
  ctx.fillStyle = o.style === "story" ? "#8c3d12" : o.style === "blackboard" ? "#ffe9a8" : "#f2aaf0";
  ctx.fillText(o.brand || "ABASS ACADEMY", w / 2, h * 0.085);
  setFont(ctx, 20 * s, 500);
  ctx.fillStyle = p.inkSoft;
  ctx.fillText("الأستاذ أسامة عباس · معلم لغة عربية", w / 2, h * 0.085 + 34 * s);

  // العنوان الفرعي أسفل المشهد
  if (o.scene.subtitle) {
    setFont(ctx, 24 * s, 600);
    ctx.fillStyle = p.inkSoft;
    ctx.fillText(o.scene.subtitle, w / 2, h * 0.855, w * 0.9);
  }

  // عدّاد المشاهد وشريط تقدم الفيلم
  setFont(ctx, 18 * s, 600);
  ctx.fillStyle = p.inkSoft;
  ctx.fillText(`مشهد ${o.index + 1} من ${o.total}`, w / 2, h * 0.945);
  const barW = w * 0.34;
  const barX = (w - barW) / 2;
  const barY = h * 0.965;
  ctx.fillStyle = o.style === "story" ? "rgba(90,60,25,.18)" : "rgba(255,255,255,.18)";
  roundRect(ctx, barX, barY, barW, 5 * s, 3 * s);
  ctx.fill();
  const progress = o.filmDuration > 0 ? clamp(o.elapsed / o.filmDuration, 0, 1) : 0;
  ctx.fillStyle = p.accent;
  roundRect(ctx, barX + barW * (1 - progress), barY, barW * progress, 5 * s, 3 * s);
  ctx.fill();
}

/* ============================ توليد المشاهد من النص ============================ */

export function scenesFromText(script: string, style: VideoStyle, hook = ""): Scene[] {
  const clean = [hook.trim(), script.trim()].filter(Boolean).join(". ");
  const sentences = clean
    .split(/[.!؟?\n؛;]+/)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => s.length > 1);
  const subtitles: Record<VideoStyle, string> = {
    cinematic: "اكتشف القاعدة بنفسك · ABASS ACADEMY",
    blackboard: "خطوة بخطوة على السبورة · ABASS ACADEMY",
    story: "حكاية نحوية قصيرة · ABASS ACADEMY",
  };
  const icons = ["✦", "📘", "✍️", "✓", "◈"];
  return sentences.map((text, i) => {
    const words = text.split(/\s+/).filter(Boolean);
    const duration = clamp(words.length / 2.4 + 1.2, 2.5, 9);
    const title = words.slice(0, 4).join(" ");
    const type: SceneType = i === 0 ? "capsule" : SCENE_TYPES[i % SCENE_TYPES.length];
    const items = type === "cards" || type === "compare"
      ? text.split(/[،,]/).map((x) => x.trim()).filter(Boolean).slice(0, 3)
      : [];
    return {
      id: newId(),
      type,
      title: title.length > 40 ? title.slice(0, 40) + "…" : title,
      text,
      subtitle: subtitles[style],
      icon: icons[i % icons.length],
      duration: Number(duration.toFixed(1)),
      items,
      headers: ["الأصل", "الصيغة"],
    };
  });
}

/* ============================ القوالب التعليمية ============================ */

function scene(part: Partial<Scene> & { type: SceneType; title: string }): Scene {
  return {
    id: newId(),
    text: "",
    subtitle: "ABASS ACADEMY · اللغة العربية",
    icon: "✦",
    duration: 5,
    items: [],
    headers: ["الأصل", "الصيغة"],
    ...part,
  };
}

export type Template = { id: string; label: string; desc: string; build: () => Storyboard };

export const TEMPLATES: Template[] = [
  {
    id: "grammar",
    label: "قواعد",
    desc: "تعريف + قاعدة + أمثلة + تدريب",
    build: () => ({
      title: "درس قواعد",
      style: "blackboard",
      ratio: "16:9",
      hook: "سؤال يفتح الشهية للقاعدة",
      script: "",
      scenes: [
        scene({ type: "kinetic", title: "[اكتب اسم القاعدة]", text: "[اكتب سؤال الهوك هنا]", duration: 4, icon: "✏️" }),
        scene({ type: "capsule", title: "التعريف", text: "[اكتب تعريف القاعدة كما في الكتاب المدرسي]", duration: 6, icon: "📘" }),
        scene({ type: "cards", title: "أمثلة", items: ["[مثال ١] ← [الصيغة]", "[مثال ٢] ← [الصيغة]", "[مثال ٣] ← [الصيغة]"], duration: 7, icon: "✍️" }),
        scene({ type: "device", title: "[اكتب سؤال التدريب]", items: ["[اختيار ١]", "[اختيار ٢ ✓]", "[اختيار ٣]"], duration: 6, icon: "✓" }),
      ],
    }),
  },
  {
    id: "reading",
    label: "قراءة ونصوص",
    desc: "مقتطف + فكرة + مفردات + سؤال",
    build: () => ({
      title: "درس قراءة",
      style: "story",
      ratio: "16:9",
      hook: "ماذا تعرف عن موضوع النص؟",
      script: "",
      scenes: [
        scene({ type: "kinetic", title: "[عنوان النص]", text: "[مقدمة قصيرة]", duration: 4, icon: "📖" }),
        scene({ type: "capsule", title: "الفكرة العامة", text: "[اكتب الفكرة العامة للنص]", duration: 6, icon: "◈" }),
        scene({ type: "cards", title: "مفردات", items: ["[الكلمة] ← [معناها]", "[الكلمة] ← [معناها]"], duration: 6, icon: "✍️" }),
        scene({ type: "device", title: "[سؤال على النص]", items: ["[اختيار ١]", "[اختيار ٢ ✓]", "[اختيار ٣]"], duration: 6, icon: "✓" }),
      ],
    }),
  },
  {
    id: "spelling",
    label: "إملاء",
    desc: "كلمة + قاعدة إملائية + تنبيه",
    build: () => ({
      title: "درس إملاء",
      style: "blackboard",
      ratio: "16:9",
      hook: "كلمة كثير بنغلط فيها… ليه؟",
      script: "",
      scenes: [
        scene({ type: "kinetic", title: "[الكلمة]", text: "[اكتب الكلمة في جملة]", duration: 4, icon: "✏️" }),
        scene({ type: "capsule", title: "القاعدة", text: "[اكتب القاعدة الإملائية]", duration: 6, icon: "📘" }),
        scene({ type: "compare", title: "صح وغلط", headers: ["صحيحة", "خاطئة"], items: ["[الصحيحة] | [الخاطئة]", "[الصحيحة] | [الخاطئة]"], duration: 6, icon: "◈" }),
        scene({ type: "device", title: "[اختر الكتابة الصحيحة]", items: ["[كتابة ١]", "[كتابة ٢ ✓]", "[كتابة ٣]"], duration: 6, icon: "✓" }),
      ],
    }),
  },
  {
    id: "expression",
    label: "تعبير",
    desc: "عناصر الموضوع + مقدمة + عرض + خاتمة",
    build: () => ({
      title: "درس تعبير",
      style: "story",
      ratio: "16:9",
      hook: "إزاي تكتب موضوع كامل من غير ما تتوه؟",
      script: "",
      scenes: [
        scene({ type: "capsule", title: "عناصر الموضوع", text: "[اكتب عناصر الموضوع]", duration: 6, icon: "◈" }),
        scene({ type: "cards", title: "المقدمة", items: ["[جملة افتتاحية]", "[جملة تمهيدية]"], duration: 6, icon: "✍️" }),
        scene({ type: "capsule", title: "العرض", text: "[اكتب أفكار العرض]", duration: 7, icon: "📘" }),
        scene({ type: "kinetic", title: "الخاتمة", text: "[اكتب خاتمة الموضوع]", duration: 5, icon: "✓" }),
      ],
    }),
  },
  {
    id: "vocab",
    label: "مفردات",
    desc: "كلمة + معنى + مرادف وضد + استخدام",
    build: () => ({
      title: "درس مفردات",
      style: "cinematic",
      ratio: "16:9",
      hook: "كلمة واحدة تفتح معنى كبير",
      script: "",
      scenes: [
        scene({ type: "kinetic", title: "[الكلمة]", text: "[النطق أو الوزن]", duration: 4, icon: "✦" }),
        scene({ type: "capsule", title: "المعنى", text: "[اكتب معنى الكلمة]", duration: 5, icon: "📘" }),
        scene({ type: "compare", title: "مرادف وضد", headers: ["مرادف", "ضد"], items: ["[المرادف] | [الضد]"], duration: 5, icon: "◈" }),
        scene({ type: "cards", title: "استخدام", items: ["[جملة فيها الكلمة]", "[جملة تانية]"], duration: 6, icon: "✍️" }),
      ],
    }),
  },
  {
    id: "quiz",
    label: "اختبار ومراجعة",
    desc: "سؤال + اختيارات + إجابة + تذكير",
    build: () => ({
      title: "مراجعة سريعة",
      style: "cinematic",
      ratio: "16:9",
      hook: "جاهز للمراجعة؟",
      script: "",
      scenes: [
        scene({ type: "kinetic", title: "مراجعة", text: "[اسم الوحدة أو الدرس]", duration: 4, icon: "✦" }),
        scene({ type: "device", title: "[السؤال الأول]", items: ["[اختيار ١]", "[اختيار ٢ ✓]", "[اختيار ٣]"], duration: 7, icon: "✓" }),
        scene({ type: "device", title: "[السؤال الثاني]", items: ["[اختيار ١ ✓]", "[اختيار ٢]", "[اختيار ٣]"], duration: 7, icon: "✓" }),
        scene({ type: "capsule", title: "تذكير", text: "[اكتب أهم نقطة تحفظها]", duration: 5, icon: "📘" }),
      ],
    }),
  },
];

/** ستوري بورد «اسم المفعول» — ٣٠ ثانية، جاهز للمراجعة قبل أي ربط. */
export function masdarPreset(): Storyboard {
  return {
    title: "اسم المفعول — الصف الثالث الإعدادي",
    style: "cinematic",
    ratio: "9:16",
    hook: "هل تعرف كيف يتحول الفعل إلى اسم يدل على من وقع عليه الفعل؟",
    script: "",
    scenes: [
      scene({
        type: "capsule",
        title: "هل تعرف؟",
        text: "هل تعرف كيف يتحول الفعل إلى اسم يدل على من وقع عليه الفعل؟",
        subtitle: "سؤال البداية · ABASS ACADEMY",
        icon: "✦",
        duration: 4,
      }),
      scene({
        type: "capsule",
        title: "اسم المفعول",
        text: "اسم مشتق يدل على من وقع عليه الفعل.",
        subtitle: "القاعدة",
        icon: "📘",
        duration: 6,
      }),
      scene({
        type: "kinetic",
        title: "من الفعل الثلاثي",
        text: "نصوغه على وزن مَفْعُول.",
        subtitle: "الوزن",
        icon: "✍️",
        duration: 5,
      }),
      scene({
        type: "cards",
        title: "أمثلة",
        text: "لاحظ تحول الفعل إلى اسم المفعول",
        items: ["كَتَبَ ← مَكْتُوب", "حَفِظَ ← مَحْفُوظ", "فَهِمَ ← مَفْهُوم"],
        subtitle: "أمثلة تطبيقية",
        icon: "✍️",
        duration: 7,
      }),
      scene({
        type: "compare",
        title: "الفرق",
        headers: ["الفعل", "اسم المفعول"],
        items: ["كَتَبَ | مَكْتُوب", "حَفِظَ | مَحْفُوظ"],
        subtitle: "قارن بنفسك",
        icon: "◈",
        duration: 4,
      }),
      scene({
        type: "device",
        title: "ما اسم المفعول من الفعل شَرِبَ؟",
        text: "اختر الإجابة الصحيحة",
        items: ["شارِب", "مَشْرُوب ✓", "شُرْب"],
        subtitle: "سؤال ختامي",
        icon: "✓",
        duration: 4,
      }),
    ],
  };
}
