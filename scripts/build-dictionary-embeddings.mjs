#!/usr/bin/env node
/**
 * يبني متجهات البحث بالمعنى لمداخل القاموس مرة واحدة، ويخزنها في
 * src/data/dictionary-embeddings.json مع hash لكل محتوى، فإعادة التشغيل
 * تعمل embedding للمداخل اللي اتغيرت بس.
 *
 * التشغيل:  GEMINI_API_KEY=... node scripts/build-dictionary-embeddings.mjs
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const SOURCE = resolve(ROOT, 'src/lib/dictionary.ts');
const OUT = resolve(ROOT, 'src/data/dictionary-embeddings.json');
const MODEL = process.env.DICTIONARY_EMBED_MODEL || 'text-embedding-004';
const KEY = (process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY || '').trim();
const BASE = process.env.GOOGLE_EMBED_BASE || 'https://generativelanguage.googleapis.com/v1beta';

/** يستخرج مصفوفة المداخل من ملف TypeScript بدون أي تشغيل لكود المشروع. */
function extractEntries(source) {
  const marker = 'export const dictionaryEntries: DictionaryEntry[] =';
  const start = source.indexOf(marker);
  if (start < 0) throw new Error('لم أجد dictionaryEntries في الملف');
  const assign = source.indexOf('= [', start);
  if (assign < 0) throw new Error('لم أجد بداية المصفوفة');
  const open = assign + 2;
  let depth = 0;
  let end = -1;
  for (let i = open; i < source.length; i += 1) {
    const ch = source[i];
    if (ch === '[') depth += 1;
    else if (ch === ']') {
      depth -= 1;
      if (depth === 0) { end = i; break; }
    }
  }
  if (end < 0) throw new Error('لم أجد نهاية المصفوفة');
  const literal = source.slice(open, end + 1);
  // eslint-disable-next-line no-new-func
  const entries = new Function(`return ${literal}`)();
  if (!Array.isArray(entries) || !entries.length) throw new Error('المصفوفة فاضية');
  return entries;
}

const embedText = (entry) => [
  entry.word,
  entry.meaning,
  entry.synonym ? `مرادف: ${entry.synonym}` : '',
  entry.antonym ? `مضاد: ${entry.antonym}` : '',
  entry.root ? `جذر: ${entry.root}` : '',
  entry.example || '',
].filter(Boolean).join(' | ');

const hashOf = (text) => createHash('sha256').update(text).digest('hex').slice(0, 32);

async function embed(text) {
  const response = await fetch(`${BASE}/models/${encodeURIComponent(MODEL)}:embedContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY },
    body: JSON.stringify({ model: `models/${MODEL}`, content: { parts: [{ text }] } }),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(`فشل embedding (${response.status}): ${JSON.stringify(body).slice(0, 200)}`);
  const vector = body?.embedding?.values;
  if (!Array.isArray(vector) || !vector.length) throw new Error('النموذج رجع متجهًا فارغًا');
  return vector;
}

async function main() {
  const entries = extractEntries(await readFile(SOURCE, 'utf8'));
  let previous = { model: MODEL, dim: 0, entries: [] };
  try {
    previous = JSON.parse(await readFile(OUT, 'utf8'));
  } catch { /* أول مرة */ }

  const cache = new Map((previous.entries || []).map((item) => [item.word, item]));
  const sameModel = previous.model === MODEL;
  const results = [];
  let created = 0;
  let reused = 0;

  for (const entry of entries) {
    const text = embedText(entry);
    const hash = hashOf(text);
    const cached = cache.get(entry.word);
    if (sameModel && cached && cached.hash === hash && Array.isArray(cached.vector) && cached.vector.length) {
      results.push(cached);
      reused += 1;
      continue;
    }
    if (!KEY) {
      results.push(cached && cached.hash === hash ? cached : { word: entry.word, hash, vector: [] });
      continue;
    }
    const vector = await embed(text);
    results.push({ word: entry.word, hash, vector });
    created += 1;
    process.stdout.write(`✓ ${entry.word}\n`);
  }

  const dim = results.find((item) => item.vector.length)?.vector.length ?? 0;
  const payload = {
    model: MODEL,
    dim,
    generatedAt: new Date().toISOString(),
    entries: results.filter((item) => item.vector.length),
  };
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(payload), 'utf8');
  console.log(`\nالمداخل: ${entries.length} · جديد: ${created} · من الكاش: ${reused} · الأبعاد: ${dim}`);
  if (!KEY && created === 0) console.log('مفيش مفتاح AI، فالمتجهات لم تُحسب.');
}

main().catch((error) => {
  console.error('فشل بناء المتجهات:', error.message);
  process.exit(1);
});
