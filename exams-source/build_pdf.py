#!/usr/bin/env python3
"""Build ABASS ACADEMY branded exam PDFs from content JSON."""
import json, os, subprocess, sys, html

ROOT = "/workspace/exam"
FONT_DIR = "/usr/share/fonts/truetype/noto"
LOGO = "/workspace/acad/public/icon-512.png"

NAVY = "#0f2347"
GOLD = "#c9a24b"

def esc(s):
    return html.escape(s, quote=False)

CSS = f"""
@font-face {{ font-family: 'Naskh'; src: url('file://{FONT_DIR}/NotoNaskhArabic-Regular.ttf'); font-weight: 400; }}
@font-face {{ font-family: 'Naskh'; src: url('file://{FONT_DIR}/NotoNaskhArabic-Bold.ttf'); font-weight: 700; }}
@page {{ size: A4; margin: 10mm 14mm 13mm 14mm; }}
* {{ box-sizing: border-box; }}
html, body {{ margin:0; padding:0; }}
body {{ font-family: 'Naskh', serif; direction: rtl; color:#111827; font-size:12.4pt; line-height:1.95; }}
.page-head {{ display:flex; align-items:center; justify-content:space-between; border-bottom:2.5px solid {GOLD}; padding-bottom:5px; margin-bottom:12px; }}
.page-head .brand {{ display:flex; align-items:center; gap:8px; }}
.page-head img {{ width:13mm; height:13mm; border-radius:3px; }}
.page-head .bn {{ font-weight:700; font-size:10.5pt; color:{NAVY}; line-height:1.25; }}
.page-head .bn small {{ display:block; font-weight:400; font-size:8.6pt; color:#6b7280; }}
.page-head .meta {{ font-size:9.4pt; color:#4b5563; text-align:left; line-height:1.5; }}

/* cover */
.cover {{ height: 252mm; display:flex; flex-direction:column; justify-content:space-between; }}
.cover-top {{ border:2.5px solid {NAVY}; border-radius:10px; padding:14mm 10mm 10mm; text-align:center; background:linear-gradient(180deg,#ffffff,#f7f9fd); }}
.cover-logo {{ width:34mm; height:34mm; margin:0 auto 6mm; display:block; border-radius:8px; }}
.cover-brand {{ font-family:'Naskh',serif; font-size:16pt; font-weight:700; letter-spacing:.5px; color:{NAVY}; }}
.cover-brand-ar {{ font-size:19pt; font-weight:700; color:{GOLD}; margin-top:1mm; }}
.cover-badge {{ display:block; width:max-content; margin:5mm auto 0; border:1.6px solid {GOLD}; color:#8a6a1f; background:#fffaf0; border-radius:999px; padding:1.6mm 7mm; font-size:11.5pt; font-weight:700; }}
.cover-rule {{ width:46mm; height:3px; background:{GOLD}; margin:5mm auto; }}
.cover-title {{ font-size:27pt; font-weight:700; color:{NAVY}; line-height:1.4; margin:2mm 0 0; }}
.cover-sub {{ font-size:15pt; color:#334155; margin-top:2mm; }}
.cover-grade {{ display:inline-block; margin-top:6mm; background:{NAVY}; color:#fff; font-size:15pt; font-weight:700; padding:2.5mm 10mm; border-radius:999px; }}
.cover-facts {{ display:flex; gap:4mm; justify-content:center; margin-top:8mm; flex-wrap:wrap; }}
.cover-fact {{ border:1px solid #d7dde8; border-radius:8px; padding:2.5mm 6mm; font-size:11pt; color:{NAVY}; background:#fff; }}
.cover-fact b {{ color:{GOLD}; }}
.cover-fields {{ margin-top:9mm; border-top:1.5px dashed #c3cbd8; padding-top:6mm; font-size:12.5pt; }}
.cover-fields div {{ margin:3mm 0; }}
.cover-fields span {{ display:inline-block; border-bottom:1.5px dotted #64748b; min-width:62mm; }}
.cover-foot {{ text-align:center; font-size:9.6pt; color:#6b7280; border-top:1px solid #e5e7eb; padding-top:4mm; }}

/* sections */
.section {{ margin: 0 0 7mm; }}
.sheet {{ width:100%; border-collapse:collapse; table-layout:fixed; page-break-before: always; }}
.sheet > tbody > tr > td {{ padding:0; vertical-align:top; }}
.page-head {{ page-break-after: avoid; }}
.cover {{ page-break-after: avoid; }}
h2 {{ font-size:14pt; font-weight:700; color:#fff; background:{NAVY}; padding:2mm 4mm; border-radius:6px; margin:6mm 0 3mm; page-break-after:avoid; }}
h2 .pts {{ float:left; font-size:10.5pt; font-weight:400; color:#ffe6a1; }}
.hint {{ font-weight:700; color:{NAVY}; margin:2mm 0 2mm; page-break-after:avoid; }}
.paper-note {{ font-size:9.4pt; color:#7c4a03; background:#fff8e6; border:1px dashed #e0c17a; border-radius:6px; padding:1.5mm 3mm; margin:0 0 3mm; }}
.passage {{ background:#f7f9fc; border:1px solid #dbe3ef; border-radius:8px; padding:3.5mm 4mm; margin:2mm 0 4mm; text-align:justify; page-break-inside:avoid; }}
.poem {{ background:#fffdf5; border:1px solid #e8d9a8; border-radius:8px; padding:4mm; margin:2mm 0 4mm; page-break-inside:avoid; }}
.poem table {{ width:100%; border-collapse:collapse; }}
.poem td {{ text-align:center; padding:1.6mm 2mm; font-size:13.4pt; }}
.poem td.h {{ color:{GOLD}; }}
.stem {{ font-weight:700; color:{NAVY}; margin:3mm 0 1mm; page-break-after:avoid; }}
.divider {{ font-weight:700; color:#7c4a03; background:#fff8e6; border-right:4px solid {GOLD}; padding:1.5mm 3mm; border-radius:4px; margin:5mm 0 2mm; page-break-after:avoid; }}
.item {{ margin:1.5mm 0 2.5mm; page-break-inside:avoid; }}
.item .n {{ font-weight:700; color:{NAVY}; }}
.item .opts {{ color:#1f2937; }}
.lines {{ margin-top:1.5mm; }}
.lines div {{ border-bottom:1.2px dotted #94a3b8; height:7.4mm; }}
.origin-note {{ font-size:9.6pt; color:#6b7280; font-style:italic; margin:1mm 0 2mm; }}
u {{ text-decoration:underline; text-underline-offset:2px; text-decoration-thickness:2px; }}
.copyline {{ font-size:15pt; text-align:center; margin:3mm 0; }}
.teacher {{ margin-top:2mm; font-size:10pt; color:#6b7280; }}
.turnpage {{ page-break-after:always; }}

/* key */
.key-title {{ text-align:center; margin:0 0 5mm; }}
.key-title h1 {{ font-size:21pt; color:{NAVY}; margin:0; }}
.key-title p {{ margin:1mm 0 0; color:#6b7280; font-size:10.5pt; }}
table.key, table.dist {{ width:100%; border-collapse:collapse; font-size:10.6pt; margin:2mm 0 5mm; }}
table.key th, table.key td, table.dist th, table.dist td {{ border:1px solid #cbd5e1; padding:1.8mm 2.4mm; vertical-align:top; text-align:right; }}
table.key th, table.dist th {{ background:{NAVY}; color:#fff; font-weight:700; }}
table.key tr:nth-child(even) td {{ background:#f8fafc; }}
table.key td.a {{ color:#14532d; font-weight:700; }}
.tag {{ display:inline-block; font-size:8.6pt; background:#fdecea; color:#9b1c1c; border-radius:4px; padding:0 2mm; }}
.tag.auto {{ background:#e8f5ec; color:#166534; }}
"""

TYPE_LABEL = {"mcq": "اختيار من متعدد", "tf": "صح / خطأ", "fill": "إكمال", "essay": "مقالي"}

def item_html(it):
    n = it.get("n", "")
    kind = it["kind"]
    text = esc(it["text"])
    if it.get("underlined"):
        text = text.replace(esc(it["underlined"]), "<u>" + esc(it["underlined"]) + "</u>")
    out = []
    opts = ""
    if kind == "mcq":
        opts = ' <span class="opts">(' + " - ".join(esc(o) for o in it["options"]) + ')</span>'
    elif kind == "tf":
        opts = ' <span class="opts">(     )</span>'
    out.append(f'<div class="item"><span class="n">{esc(n)}</span> {text}{opts}</div>')
    if kind == "essay":
        n_lines = it.get("lines", 2)
        out.append('<div class="lines">' + "".join(["<div></div>"] * n_lines) + "</div>")
    return "\n".join(out)

def section_html(sec, idx, total, mode="teacher"):
    pts = sum(b.get("points", 0) for b in sec["blocks"] if b["type"] == "item")
    h = [f'<div class="section"><h2>{esc(sec["title"])}<span class="pts">({pts} درجة)</span></h2>']
    if sec.get("hint"):
        h.append(f'<div class="hint">{esc(sec["hint"])}</div>')
    if sec.get("paper_note") and mode == "teacher":
        h.append(f'<div class="paper-note">ملاحظة إعداد: {esc(sec["paper_note"])}</div>')
    for b in sec["blocks"]:
        t = b["type"]
        if t == "passage":
            h.append(f'<div class="passage">{esc(b["text"])}</div>')
        elif t == "poem":
            rows = "".join(
                f'<tr><td class="h">{esc(a)}</td><td class="h">{esc(bb)}</td></tr>' for a, bb in b["lines"]
            )
            h.append(f'<div class="poem"><table>{rows}</table></div>')
        elif t == "stem":
            h.append(f'<div class="stem">{esc(b["text"])}</div>')
        elif t == "divider":
            h.append(f'<div class="divider">{esc(b["text"])}</div>')
        elif t == "origin-note":
            h.append(f'<div class="origin-note">[كما في الأصل: {esc(b["text"])}]</div>')
        elif t == "copyline":
            h.append(f'<div class="copyline">{esc(b["text"])}</div>')
        elif t == "item":
            h.append(item_html(b))
    h.append("</div>")
    return "\n".join(h)

def key_html(data):
    rows = []
    for sec in data["sections"]:
        items = [b for b in sec["blocks"] if b["type"] == "item"]
        if not items:
            continue
        rows.append(f'<tr><td colspan="4" style="background:#eef2fa;font-weight:700;color:{NAVY}">{esc(sec["title"])}</td></tr>')
        for it in items:
            label = TYPE_LABEL.get(it["kind"], it["kind"])
            tag = '<span class="tag">مراجعة</span>' if it.get("review") else ""
            auto = ' <span class="tag auto">تصحيح آلي</span>' if it["kind"] in ("mcq", "tf") else ""
            q = esc((it.get("n", "") + " " + it.get("text", "")).strip()) or "—"
            if it["kind"] == "mcq":
                q += " <span style='color:#6b7280'>(" + " - ".join(esc(o) for o in it["options"]) + ")</span>"
            ans = esc(it.get("answer", ""))
            rub = f'<div style="font-size:9pt;color:#6b7280">توزيع: {esc(it["rubric"])}</div>' if it.get("rubric") else ""
            rows.append(f'<tr><td>{q}</td><td>{label}{auto}{tag}</td><td class="a">{ans}{rub}</td><td style="text-align:center">{it.get("points", 0)}</td></tr>')
    return f"""
<div class="key-title">
  <h1>نموذج الإجابة</h1>
  <p>{esc(data['grade'])} — {esc(data['subject'])} — {esc(data['paper'])} — {esc(data['year'])}</p>
  <p>ABASS ACADEMY — أكاديمية عباس</p>
</div>
<table class="key">
  <thead><tr><th style="width:47%">السؤال</th><th style="width:16%">النوع</th><th style="width:29%">الإجابة</th><th style="width:8%">الدرجة</th></tr></thead>
  <tbody>{''.join(rows)}</tbody>
</table>
"""

def dist_html(data):
    rows = []
    total = 0
    auto = 0
    n_items = 0
    for sec in data["sections"]:
        items = [b for b in sec["blocks"] if b["type"] == "item"]
        if not items:
            continue
        p = sum(i.get("points", 0) for i in items)
        a = sum(i.get("points", 0) for i in items
                if i["kind"] in ("mcq", "tf") or (i["kind"] == "fill" and i.get("accept")))
        total += p
        auto += a
        n_items += len(items)
        rows.append(f'<tr><td>{esc(sec["title"])}</td><td style="text-align:center">{len(items)}</td><td style="text-align:center">{p}</td><td style="text-align:center">{a}</td></tr>')
    rows.append(f'<tr><td><b>المجموع</b></td><td style="text-align:center"><b>{n_items}</b></td><td style="text-align:center"><b>{total}</b></td><td style="text-align:center"><b>{auto}</b></td></tr>')
    return f"""
<div class="stem" style="font-size:13pt">توزيع الدرجات (الورقة الأصلية لم تحدد الدرجات)</div>
<p style="font-size:10.4pt;color:#4b5563;margin:0 0 3mm">القاعدة المطبقة: كل بند اختيار من متعدد أو صح/خطأ أو إكمال قصير = درجة واحدة، وكل سؤال مقالي أو تفسيري = درجتان، والتعبير = 6 درجات، والخط = درجتان. البنود التي تعتمد على نص الاستماع أو على إملاء المعلم تُترك للتصحيح اليدوي.</p>
<table class="dist">
  <thead><tr><th>القسم</th><th style="width:14%">عدد البنود</th><th style="width:14%">الدرجة</th><th style="width:20%">منها قابل للتصحيح الآلي</th></tr></thead>
  <tbody>{''.join(rows)}</tbody>
</table>
<p style="font-size:10pt;color:#6b7280">هذا التوزيع مقترح وموثّق، ويحتاج اعتماد المعلم قبل النشر.</p>
"""

def sums(data):
    n = m = 0
    for sec in data["sections"]:
        for b in sec["blocks"]:
            if b["type"] == "item":
                n += 1
                m += b.get("points", 0)
    return n, m

def ltr(s):
    return f'<span dir="ltr" style="unicode-bidi:isolate;display:inline-block">{s}</span>'

def page_head(data):
    return f"""
<div class="page-head">
  <div class="brand">
    <img src="file://{LOGO}" alt="">
    <div class="bn">ABASS ACADEMY<small>أكاديمية عباس — {esc(data['subject'])}</small></div>
  </div>
  <div class="meta">{esc(data['paper'])} · {esc(data['grade'])}<br>{ltr(esc(data['year']))}</div>
</div>
"""

def cover_html(data, mode="teacher"):
    badge = ("ورقة الطالب", "الدرجة النهائية: %d درجة" % sums(data)[1]) if mode == "student" else (
        "نسخة المعلم — بها نموذج الإجابة", "الدرجة النهائية: %d درجة على %d بندًا (التوزيع في آخر الملف)" % (sums(data)[1], sums(data)[0]))
    return f"""
<div class="cover">
  <div class="cover-top">
    <img class="cover-logo" src="file://{LOGO}" alt="">
    <div class="cover-brand">ABASS ACADEMY</div>
    <div class="cover-brand-ar">أكاديمية عباس</div>
    <div class="cover-rule"></div>
    <div class="cover-title">{esc(data['paper'])}</div>
    <div class="cover-sub">مادة: {esc(data['subject'])}</div>
    <div class="cover-grade">{esc(data['grade'])}</div>
    <div class="cover-badge">{badge[0]}</div>
    <div class="cover-facts">
      <div class="cover-fact">العام الدراسي: <b>{ltr(esc(data['year']))}</b></div>
      <div class="cover-fact">الزمن: <b>{esc(data['time'])}</b></div>
    </div>
    <div class="cover-fields">
      <div>اسم الطالب: <span></span></div>
      <div>رقم الجلوس: <span></span></div>
      <div>الصف: <span></span></div>
    </div>
  </div>
  <div class="cover-foot">
    {badge[1]}<br>
    إعداد وتنسيق: أكاديمية عباس — ABASS ACADEMY
  </div>
</div>
<div class="turnpage"></div>
"""

def build(name, data, mode="teacher"):
    parts = [f"<!doctype html><html lang='ar' dir='rtl'><head><meta charset='utf-8'><title>{esc(data['paper'])} — {esc(data['grade'])}</title><style>{CSS}</style></head><body>"]
    parts.append(cover_html(data, mode))
    parts.append('<table class="sheet"><thead><tr><td>' + page_head(data) + '</td></tr></thead><tbody><tr><td>')
    for i, sec in enumerate(data["sections"]):
        parts.append(section_html(sec, i, len(data["sections"]), mode))
    if mode == "teacher":
        parts.append('<div class="turnpage"></div>')
        parts.append(key_html(data))
        parts.append(dist_html(data))
    parts.append('</td></tr></tbody></table>')
    parts.append("</body></html>")
    html_path = os.path.join(ROOT, name + ".html")
    pdf_path = os.path.join("/downloads", name + ".pdf")
    with open(html_path, "w", encoding="utf-8") as f:
        f.write("\n".join(parts))
    subprocess.run([
        "google-chrome", "--headless=new", "--disable-gpu", "--no-sandbox",
        "--no-pdf-header-footer", "--run-all-compositor-stages-before-draw",
        "--virtual-time-budget=8000",
        f"--print-to-pdf={pdf_path}", "file://" + html_path,
    ], check=True, capture_output=True)
    print("built", pdf_path)
    return pdf_path

if __name__ == "__main__":
    for nm in ("grade4", "grade2"):
        with open(os.path.join(ROOT, nm + ".json"), encoding="utf-8") as f:
            data = json.load(f)
        build(nm + "-student", data, mode="student")
        build(nm + "-teacher", data, mode="teacher")
