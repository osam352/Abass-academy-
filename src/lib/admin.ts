import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
/** Finish a server action: redirect back with a message (errors come from Postgres/RLS, so permission failures are shown, not hidden). */
export async function done(p: PromiseLike<{ error: { message: string } | null }>, back: string, ok = 'تم الحفظ') {
  const { error } = await p;
  revalidatePath(back);
  const sep = back.includes('?') ? '&' : '?';
  redirect(back + sep + (error ? 'error=' + encodeURIComponent('تعذر التنفيذ: ' + error.message) : 'ok=' + encodeURIComponent(ok)));
}
export const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
export const num = (fd: FormData, k: string) => (str(fd, k) === '' ? null : Number(str(fd, k)));
