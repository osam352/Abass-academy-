import { NextResponse } from 'next/server';
import { session } from '@/lib/auth';
import { isActive, isStaffProfile } from '@/lib/roles';
import { db } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const BUCKETS = ['lesson-media', 'lesson-audio', 'resources'];

async function walk(s: any, bucket: string, prefix: string, depth: number, acc: { files: number; bytes: number }) {
  const { data, error } = await s.storage.from(bucket).list(prefix, { limit: 1000 });
  if (error || !data) return;
  for (const entry of data) {
    const size = Number((entry as any).metadata?.size || 0);
    const isFolder = !(entry as any).metadata && !size;
    if (isFolder && depth > 0) await walk(s, bucket, prefix ? prefix + '/' + entry.name : entry.name, depth - 1, acc);
    else if (size > 0) { acc.files += 1; acc.bytes += size; }
  }
}

export async function GET() {
  try {
    const { user, profile } = await session();
    if (!user || !profile || !isActive(profile)) return NextResponse.json({ error: 'سجّل الدخول بحساب نشط أولًا.' }, { status: 401 });
    if (!isStaffProfile(profile)) return NextResponse.json({ error: 'ليس لديك صلاحية الوصول.' }, { status: 403 });
    const s = db();
    const out: Record<string, any> = {};
    let total = 0;
    for (const bucket of BUCKETS) {
      const acc = { files: 0, bytes: 0 };
      await walk(s, bucket, '', 4, acc);
      out[bucket] = { files: acc.files, mb: Math.round((acc.bytes / (1024 * 1024)) * 100) / 100 };
      total += acc.bytes;
    }
    return NextResponse.json({ buckets: out, totalMb: Math.round((total / (1024 * 1024)) * 100) / 100 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'خطأ غير متوقع.' }, { status: 500 });
  }
}
