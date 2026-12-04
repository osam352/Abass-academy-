import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { db, hasEnv } from '@/lib/supabase';
export async function POST(req: Request) {
  if (hasEnv()) await db().auth.signOut();
  revalidatePath('/', 'layout');
  return NextResponse.redirect(new URL('/', req.url), 303);
}
