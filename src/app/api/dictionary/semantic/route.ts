import { NextResponse } from 'next/server';
import { session } from '@/lib/auth';
import { normAr } from '@/lib/ar';
import embeddingsFile from '@/data/dictionary-embeddings.json';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const json = (body: any, status = 200) => NextResponse.json(body, { status });
const MODEL = process.env.DICTIONARY_EMBED_MODEL || 'text-embedding-004';
const BASE = process.env.GOOGLE_EMBED_BASE || 'https://generativelanguage.googleapis.com/v1beta';

type Stored = { word: string; hash: string; vector: number[] };
const STORE = (embeddingsFile as { model: string; dim: number; entries: Stored[] });
const VECTORS: Stored[] = Array.isArray(STORE.entries) ? STORE.entries.filter((e) => Array.isArray(e.vector) && e.vector.length > 0) : [];

function googleKey(): string {
  return (process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY || '').trim();
}

async function embedQuery(text: string): Promise<number[] | null> {
  const key = googleKey();
  if (!key) return null;
  try {
    const response = await fetch(`${BASE}/models/${encodeURIComponent(MODEL)}:embedContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ model: `models/${MODEL}`, content: { parts: [{ text }] } }),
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

  if (!VECTORS.length) return json({ ok: false, reason: 'no_embeddings' });

  const vector = await embedQuery(query);
  if (!vector) return json({ ok: false, reason: 'no_key' });

  const scored = VECTORS
    .map((entry) => ({ word: entry.word, score: cosine(vector, entry.vector) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .filter((item) => item.score >= 0.55);

  return json({ ok: true, model: MODEL, results: scored });
}
