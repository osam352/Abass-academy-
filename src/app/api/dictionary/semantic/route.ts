import { NextResponse } from 'next/server';
import { session } from '@/lib/auth';
import { normAr } from '@/lib/ar';
import embeddingsFile from '@/data/dictionary-embeddings.json';
import { dictionaryEntries } from '@/lib/dictionary';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const json = (body: any, status = 200) => NextResponse.json(body, { status });
const MODEL = process.env.DICTIONARY_EMBED_MODEL || 'gemini-embedding-001';
const MODEL_CANDIDATES = [MODEL, 'gemini-embedding-001', 'text-embedding-004', 'embedding-001'].filter((m, i, all) => m && all.indexOf(m) === i);
const BASE = process.env.GOOGLE_EMBED_BASE || 'https://generativelanguage.googleapis.com/v1beta';
const GATEWAY_URL = process.env.WORKSHEET_AI_URL || 'https://ai-gateway.vercel.sh/v1/chat/completions';
const GATEWAY_EMBED_URL = GATEWAY_URL.replace(/\/chat\/completions\/?$/, '/embeddings');
const GATEWAY_MODEL = process.env.DICTIONARY_EMBED_GATEWAY_MODEL || `google/${MODEL}`;

type Stored = { word: string; hash: string; vector: number[] };
const STORE = (embeddingsFile as { model: string; dim: number; entries: Stored[] });
const VECTORS: Stored[] = Array.isArray(STORE.entries) ? STORE.entries.filter((e) => Array.isArray(e.vector) && e.vector.length > 0) : [];

function gatewayToken(): string {
  return (process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN || '').trim();
}

/** embedding عبر بوابة Vercel (OpenAI-compatible) — نفس بوابة مساعد الأكاديمية. */
async function gatewayEmbed(texts: string[]): Promise<number[][] | null> {
  const token = gatewayToken();
  if (!token || !texts.length) return null;
  try {
    const response = await fetch(GATEWAY_EMBED_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ model: GATEWAY_MODEL, input: texts }),
      signal: AbortSignal.timeout(20000),
      cache: 'no-store',
    });
    if (!response.ok) return null;
    const body = await response.json().catch(() => null);
    const list = Array.isArray(body?.data) ? body.data : [];
    if (list.length !== texts.length) return null;
    const vectors = list.map((item: any) => item?.embedding);
    return vectors.every((v: any) => Array.isArray(v) && v.length) ? (vectors as number[][]) : null;
  } catch {
    return null;
  }
}

function googleKey(): string {
  return (process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY || '').trim();
}

async function embedQuery(text: string): Promise<number[] | null> {
  const key = googleKey();
  if (!key) {
    const viaGateway = await gatewayEmbed([text]);
    return viaGateway ? viaGateway[0] : null;
  }
  try {
    const response = await fetch(`${BASE}/models/${encodeURIComponent(MODEL)}:embedContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ model: `models/${MODEL}`, content: { parts: [{ text }] }, outputDimensionality: 256 }),
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });
    if (!response.ok) return null;
    const body = await response.json().catch(() => null);
    const vector = body?.embedding?.values;
    return Array.isArray(vector) && vector.length ? vector : null;
  } catch {
    return null;
  }
}

/** نص المدخل اللي بنعمله embedding (نفس ترتيب سكريبت البناء). */
function entryText(entry: any): string {
  return [
    entry.word,
    entry.meaning,
    entry.synonym ? `مرادف: ${entry.synonym}` : '',
    entry.antonym ? `مضاد: ${entry.antonym}` : '',
    entry.root ? `جذر: ${entry.root}` : '',
    entry.example || '',
  ].filter(Boolean).join(' | ');
}

/** متجهات محسوبة وقت التشغيل ومحفوظة في الذاكرة — لو ملف المتجهات فاضي. */
let runtimeVectors: { word: string; vector: number[] }[] | null = null;

async function batchEmbed(texts: string[]): Promise<number[][] | null> {
  if (texts.length > 100) {
    const out: number[][] = [];
    for (let i = 0; i < texts.length; i += 100) {
      const part = await batchEmbed(texts.slice(i, i + 100));
      if (!part) return null;
      out.push(...part);
    }
    return out;
  }
  const key = googleKey();
  if (!key || !texts.length) return await gatewayEmbed(texts);
  try {
    const response = await fetch(`${BASE}/models/${encodeURIComponent(MODEL)}:batchEmbedContents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ requests: texts.map((text) => ({ model: `models/${MODEL}`, content: { parts: [{ text }] }, outputDimensionality: 256 })) }),
      signal: AbortSignal.timeout(20000),
      cache: 'no-store',
    });
    if (!response.ok) return null;
    const body = await response.json().catch(() => null);
    const list = Array.isArray(body?.embeddings) ? body.embeddings : [];
    if (list.length !== texts.length) return null;
    const vectors = list.map((item: any) => item?.values);
    return vectors.every((v: any) => Array.isArray(v) && v.length) ? (vectors as number[][]) : null;
  } catch {
    return null;
  }
}

function cosine(a: number[], b: number[]): number {
  const length = Math.min(a.length, b.length);
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < length; i += 1) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (!na || !nb) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

/** POST { q } — يرجع أقرب المداخل بالمعنى. يفشل بهدوء (ok:false) لو مفيش مفتاح أو متجهات. */
export async function POST(request: Request) {
  const { user } = await session();
  if (!user) return json({ ok: false, reason: 'auth' }, 401);

  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, reason: 'bad_request' }, 400);
  }
  const query = String(body?.q ?? '').trim().slice(0, 200);
  if (normAr(query).length < 2) return json({ ok: false, reason: 'short' });

  let pool: { word: string; vector: number[] }[] = VECTORS;
  if (!pool.length) {
    if (!runtimeVectors) {
      const texts = dictionaryEntries.map((entry) => entryText(entry));
      const vectors: (number[] | null)[] = new Array(texts.length).fill(null);
      const CONCURRENCY = 8;
      for (let start = 0; start < texts.length; start += CONCURRENCY) {
        const slice = texts.slice(start, start + CONCURRENCY);
        const got = await Promise.all(slice.map((text) => embedQuery(text)));
        got.forEach((vector, index) => { vectors[start + index] = vector; });
      }
      if (!vectors.some((vector) => vector && vector.length)) return json({ ok: false, reason: 'no_key' });
      runtimeVectors = dictionaryEntries
        .map((entry, index) => ({ word: entry.word, vector: vectors[index] || [] }))
        .filter((item) => item.vector.length > 0);
    }
    pool = runtimeVectors;
  }
  if (!pool.length) return json({ ok: false, reason: 'no_embeddings' });

  const vector = await embedQuery(query);
  if (!vector) return json({ ok: false, reason: 'no_key' });

  const scored = pool
    .map((entry) => ({ word: entry.word, score: cosine(vector, entry.vector) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .filter((item) => item.score >= 0.55);

  return json({ ok: true, model: MODEL, results: scored });
}

/** GET ?from=0&count=25 — بناء متجهات المداخل على دفعات (للمعلم فقط، لمرة واحدة). */
export async function GET(request: Request) {
  const { user, profile } = await session();
  if (!user || !profile) return json({ ok: false, reason: 'auth' }, 401);
  const staff = String((profile as any)?.role ?? '') === 'admin' || String((profile as any)?.role ?? '') === 'teacher';
  if (!staff) return json({ ok: false, reason: 'forbidden' }, 403);

  const url = new URL(request.url);
  if (url.searchParams.get('batch') === '1') {
    const start = Math.max(0, Number(url.searchParams.get('from') ?? 0) || 0);
    const size = Math.min(100, Math.max(1, Number(url.searchParams.get('count') ?? 50) || 50));
    const slice = dictionaryEntries.slice(start, start + size);
    const texts = slice.map((entry) => entryText(entry));
    const key = googleKey();
    if (!key) return json({ ok: false, reason: 'no_key' });
    const response = await fetch(`${BASE}/models/${encodeURIComponent(MODEL)}:batchEmbedContents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ requests: texts.map((text) => ({ model: `models/${MODEL}`, content: { parts: [{ text }] }, outputDimensionality: 256 })) }),
      signal: AbortSignal.timeout(25000),
      cache: 'no-store',
    });
    const raw = await response.text();
    if (!response.ok) return json({ ok: false, status: response.status, body: raw.slice(0, 300) });
    let parsed: any = null;
    try { parsed = JSON.parse(raw); } catch { parsed = null; }
    const list = Array.isArray(parsed?.embeddings) ? parsed.embeddings : [];
    const items = list.map((item: any, index: number) => ({ word: slice[index]?.word, vector: (item?.values ?? []).map((v: number) => Math.round(v * 1000) / 1000) })).filter((it: any) => it.word && it.vector.length);
    return json({ ok: true, from: start, requested: slice.length, got: items.length, dim: items[0]?.vector.length ?? 0, total: dictionaryEntries.length, items });
  }
  const from = Math.max(0, Number(url.searchParams.get('from') ?? 0) || 0);
  const count = Math.min(25, Math.max(1, Number(url.searchParams.get('count') ?? 10) || 10));
  const slice = dictionaryEntries.slice(from, from + count);
  const items: { word: string; vector: number[] }[] = [];
  const failed: string[] = [];
  for (const entry of slice) {
    const vector = await embedQuery(entryText(entry));
    if (vector && vector.length) items.push({ word: entry.word, vector: vector.map((v) => Math.round(v * 1000) / 1000) });
    else failed.push(entry.word);
    await new Promise((r) => setTimeout(r, 60));
  }
  return json({ ok: true, from, count, total: dictionaryEntries.length, dim: items[0]?.vector.length ?? 0, items, failed });
}
