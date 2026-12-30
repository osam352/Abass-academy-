import { NextResponse } from 'next/server';
import { session } from '@/lib/auth';
import { isActive, isStaffProfile } from '@/lib/roles';
import { db } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const BUCKETS = ['lesson-media', 'lesson-audio', 'resources'];

type Acc = { files: number; bytes: number };

async function listAll(s: any, bucket: string, prefix: string) {
  const { data } = await s.storage.from(bucket).list(prefix, { limit: 1000 });
  return data || [];
}

async function measureBucket(s: any, bucket: string) {
  const acc: Acc = { files: 0, bytes: 0 };
  const root = await listAll(s, bucket, '');
  const folders: string[] = [];
  for (const entry of root) {
    const size = Number((entry as any).metadata?.size || 0);
    const isFolder = (entry as any).id === null || (entry as any).id === undefined;
    if (isFolder) folders.push(entry.name);
    else { acc.files += 1; acc.bytes += size; }
  }
  const chunks: string[][] = [];
  for (let i = 0; i < folders.length; i += 12) chunks.push(folders.slice(i, i + 12));
  for (const chunk of chunks) {
    const results = await Promise.all(chunk.map(async (folder) => {
      const files = await listAll(s, bucket, folder);
      let bytes = 0; let count = 0;
      for (const f of files) { const isF = (f as any).id === null || (f as any).id === undefined; if (!isF) { bytes += Number((f as any).metadata?.size || 0); count += 1; } }
      return { bytes, count };
    }));
    for (const r of results) { acc.bytes += r.bytes; acc.files += r.count; }
  }
  return { files: acc.files, mb: Math.round((acc.bytes / (1024 * 1024)) * 100) / 100, bytes: acc.bytes };
}

export async function GET(request: Request) {
  try {
    const { user, profile } = await session();
    if (!user || !profile || !isActive(profile)) return NextResponse.json({ error: 'سجّل الدخول بحساب نشط أولًا.' }, { status: 401 });
    if (!isStaffProfile(profile)) return NextResponse.json({ error: 'ليس لديك صلاحية الوصول.' }, { status: 403 });
    const prefix = new URL(request.url).searchParams.get('prefix');
    if (prefix) {
      const s0 = db();
      const files = await listAll(s0, 'lesson-media', prefix);
      return NextResponse.json({ prefix, files: files.map((f: any) => ({ name: f.name, size: Number(f.metadata?.size || 0) })) });
    }
    const only = new URL(request.url).searchParams.get('bucket');
    const buckets = only ? [only] : BUCKETS;
    const s = db();
    const out: Record<string, any> = {};
    let totalBytes = 0;
    for (const bucket of buckets) {
      const r = await measureBucket(s, bucket);
      out[bucket] = { files: r.files, mb: r.mb };
      totalBytes += r.bytes;
    }
    return NextResponse.json({ buckets: out, totalMb: Math.round((totalBytes / (1024 * 1024)) * 100) / 100 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'خطأ غير متوقع.' }, { status: 500 });
  }
}
