import { NextResponse } from 'next/server';
import { session } from '@/lib/auth';
import { isActive, isStaffProfile } from '@/lib/roles';
import { db } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const BUCKETS = ['lesson-media', 'lesson-audio', 'resources'];

async function listAll(s: any, bucket: string, prefix: string) {
  const res = await s.storage.from(bucket).list(prefix, { limit: 1000 });
  return (res && res.data) || [];
}

async function measureBucket(s: any, bucket: string) {
  let files = 0;
  let bytes = 0;
  const root = await listAll(s, bucket, '');
  const folders: string[] = [];
  for (const entry of root as any[]) {
    const isFolder = entry.id === null || entry.id === undefined;
    if (isFolder) folders.push(entry.name);
    else { files += 1; bytes += Number(entry.metadata?.size || 0); }
  }
  for (let i = 0; i < folders.length; i += 12) {
    const chunk = folders.slice(i, i + 12);
    const parts = await Promise.all(chunk.map(async (folder) => {
      const inner = await listAll(s, bucket, folder);
      let b = 0;
      let c = 0;
      for (const f of inner as any[]) {
        const isF = f.id === null || f.id === undefined;
        if (!isF) { b += Number(f.metadata?.size || 0); c += 1; }
      }
      return { b, c };
    }));
    for (const part of parts) { bytes += part.b; files += part.c; }
  }
  return { files, bytes };
}

async function listFiles(s: any, bucket: string) {
 const root = await listAll(s, bucket, '');
 const out: { path: string; bytes: number }[] = [];
 const folders: string[] = [];
 for (const entry of root as any[]) {
  const isFolder = entry.id === null || entry.id === undefined;
  if (isFolder) folders.push(entry.name);
  else out.push({ path: entry.name, bytes: Number(entry.metadata?.size || 0) });
 }
 for (let i = 0; i < folders.length; i += 12) {
  const chunk = folders.slice(i, i + 12);
  const parts = await Promise.all(chunk.map(async (folder) => {
   const inner = await listAll(s, bucket, folder);
   return (inner as any[]).filter((f: any) => !(f.id === null || f.id === undefined)).map((f: any) => ({ path: folder + '/' + f.name, bytes: Number(f.metadata?.size || 0) }));
  }));
  for (const part of parts) out.push(...part);
 }
 return out;
}
export async function GET(request: Request) {
  try {
    const { user, profile } = await session();
    if (!user || !profile || !isActive(profile)) return NextResponse.json({ error: 'سجّل الدخول بحساب نشط أولًا.' }, { status: 401 });
    if (!isStaffProfile(profile)) return NextResponse.json({ error: 'ليس لديك صلاحية الوصول.' }, { status: 403 });
    const only = new URL(request.url).searchParams.get('bucket');
    const buckets = only ? [only] : BUCKETS;
    const s = db();
  if (new URL(request.url).searchParams.get('paths') === '1') { const bp = only || 'lesson-audio'; const fs2 = await listFiles(s, bp); const tb = fs2.reduce((a: number, f: any) => a + f.bytes, 0); return NextResponse.json({ bucket: bp, count: fs2.length, mb: Math.round((tb / (1024 * 1024)) * 100) / 100, files: fs2 }); }

    const out: Record<string, any> = {};
    let totalBytes = 0;
    for (const bucket of buckets) {
      const r = await measureBucket(s, bucket);
      out[bucket] = { files: r.files, mb: Math.round((r.bytes / (1024 * 1024)) * 100) / 100 };
      totalBytes += r.bytes;
    }
    return NextResponse.json({ buckets: out, totalMb: Math.round((totalBytes / (1024 * 1024)) * 100) / 100 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'خطأ غير متوقع.' }, { status: 500 });
  }
}
