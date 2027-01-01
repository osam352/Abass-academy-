import json, re, io, os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, "..", "src/app/exams/abass-midyear/exam-data.ts"))

def ts(s):
    return json.dumps(s, ensure_ascii=False)

def section_blocks(sec):
    out = []
    for b in sec["blocks"]:
        t = b["type"]
        if t == "passage":
            out.append({"kind": "passage", "text": b["text"]})
        elif t == "poem":
            out.append({"kind": "poem", "lines": b["lines"]})
        elif t == "stem":
            out.append({"kind": "stem", "text": b["text"]})
        elif t == "divider":
            out.append({"kind": "divider", "text": b["text"]})
        elif t in ("origin-note", "copyline"):
            out.append({"kind": "note", "text": b["text"]})
        elif t == "item":
            it = {"kind": "item", "id": b["_id"], "num": b.get("n", ""), "qkind": b["kind"],
                  "text": b.get("text", ""), "points": b.get("points", 0),
                  "model": b.get("answer", ""), "manual": False}
            if b["kind"] == "mcq":
                it["options"] = b["options"]
                it["correct"] = b["options"].index(b["answer"]) if b.get("answer") in b.get("options", []) else None
                if it["correct"] is None:
                    it["manual"] = True
            elif b["kind"] == "tf":
                it["options"] = ["صح", "خطأ"]
                it["correct"] = 0 if b.get("answer") == "صح" else (1 if b.get("answer") == "خطأ" else None)
                if it["correct"] is None:
                    it["manual"] = True
            elif b["kind"] == "fill":
                acc = [a for a in (b.get("accept") or []) if a.strip()]
                it["accept"] = acc
                if not acc:
                    it["manual"] = True
            else:
                it["manual"] = True
            out.append(it)
    return out

def build(name, data):
    sections = []
    idx = 0
    for sec in data["sections"]:
        for b in sec["blocks"]:
            if b["type"] == "item":
                idx += 1
                b["_id"] = f"{name}-q{idx}"
        entry = {"title": sec["title"], "hint": sec.get("hint", ""), "blocks": section_blocks(sec)}
        if sec.get("pending"):
            entry["pending"] = True
            entry["pendingNote"] = sec.get("pending_note", "")
        sections.append(entry)
    items = [b for s in sections if not s.get("pending") for b in s["blocks"] if b["kind"] == "item"]
    pending = [b for s in sections if s.get("pending") for b in s["blocks"] if b["kind"] == "item"]
    auto = [i for i in items if not i["manual"]]
    return {
        "slug": name,
        "title": data["paper"],
        "grade": data["grade"],
        "subject": data["subject"],
        "year": data["year"],
        "time": data["time"],
        "sections": sections,
        "itemCount": len(items),
        "autoCount": len(auto),
        "autoMarks": sum(i["points"] for i in auto),
        "manualCount": len(items) - len(auto),
        "manualMarks": sum(i["points"] for i in items if i["manual"]),
        "pendingCount": len(pending),
        "pendingMarks": sum(i["points"] for i in pending),
        "totalMarks": sum(i["points"] for i in items + pending),
    }

exams = {}
for nm in ("grade4", "grade2"):
    d = json.load(open(os.path.join(HERE, f"{nm}.json"), encoding="utf-8"))
    exams[nm] = build(nm, d)

def dump(obj, ind=0):
    pad = "  " * ind
    if isinstance(obj, dict):
        if not obj:
            return "{}"
        parts = []
        for k, v in obj.items():
            key = k if re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*", k) else json.dumps(k, ensure_ascii=False)
            parts.append(f'{pad}  {key}: {dump(v, ind + 1)}')
        return "{\n" + ",\n".join(parts) + f"\n{pad}}}"
    if isinstance(obj, list):
        if not obj:
            return "[]"
        if all(isinstance(x, str) for x in obj):
            return "[" + ", ".join(ts(x) for x in obj) + "]"
        parts = [f"{pad}  {dump(x, ind + 1)}" for x in obj]
        return "[\n" + ",\n".join(parts) + f"\n{pad}]"
    if isinstance(obj, bool):
        return "true" if obj else "false"
    if obj is None:
        return "null"
    if isinstance(obj, (int, float)):
        return str(obj)
    return ts(obj)

header = """// ملف بيانات امتحانات نصف العام — أكاديمية عباس
// مبني من الورقة الأصلية حرفيًا (انظر build_pdf.py / grade4.json / grade2.json)

export type ExamItem = {
  kind: 'item';
  id: string;
  num: string;
  qkind: 'mcq' | 'tf' | 'fill' | 'essay';
  text: string;
  points: number;
  model: string;
  manual: boolean;
  options?: string[];
  correct?: number | null;
  accept?: string[];
};

export type ExamBlock =
  | ExamItem
  | { kind: 'passage'; text: string }
  | { kind: 'poem'; lines: string[][] }
  | { kind: 'stem'; text: string }
  | { kind: 'divider'; text: string }
  | { kind: 'note'; text: string };

export type ExamSection = {
  title: string;
  hint: string;
  blocks: ExamBlock[];
  pending?: boolean;
  pendingNote?: string;
};

export type Exam = {
  slug: string;
  title: string;
  grade: string;
  subject: string;
  year: string;
  time: string;
  sections: ExamSection[];
  itemCount: number;
  autoCount: number;
  autoMarks: number;
  manualCount: number;
  manualMarks: number;
  pendingCount: number;
  pendingMarks: number;
  totalMarks: number;
};

"""

body = "export const exams: Record<'grade4' | 'grade2', Exam> = " + dump(exams, 0) + ";\n\nexport function getExam(key: 'grade4' | 'grade2'): Exam {\n  return exams[key];\n}\n"

os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, "w", encoding="utf-8") as f:
    f.write(header + body)

for k, e in exams.items():
    print(k, "items", e["itemCount"], "auto", e["autoCount"], e["autoMarks"], "manual", e["manualCount"], e["manualMarks"],
          "pending", e["pendingCount"], e["pendingMarks"], "total", e["totalMarks"])
print("wrote", OUT, os.path.getsize(OUT), "bytes")
