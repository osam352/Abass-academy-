import { notFound } from 'next/navigation';
import { requireStaff } from '@/lib/auth';
import { db } from '@/lib/supabase';
import LibraryResourceEditor from './resource-editor';

export const dynamic = 'force-dynamic';

export default async function EditLibraryResourcePage({ params }: { params: { id: string } }) {
  await requireStaff();
  const supabase = db();
  const { data: resource } = await supabase.from('resources').select('*').eq('id', params.id).maybeSingle();
  if (!resource?.file_path || !resource.file_path.toLowerCase().endsWith('.md')) notFound();
  const { data: file, error } = await supabase.storage.from('resources').download(resource.file_path);
  if (error || !file) notFound();
  return <main dir="rtl" className="mx-auto max-w-4xl space-y-5">
    <div><p className="text-sm font-bold text-blue-800">مكتبة عباس أكاديمي</p><h1 className="text-2xl font-black">تعديل الملف التعليمي</h1><p className="mt-2 text-sm text-slate-600">راجع المحتوى قبل حفظه. حالة النشر لا تتغير أثناء التعديل.</p></div>
    <LibraryResourceEditor id={resource.id} initialTitle={resource.title} initialDescription={resource.description || ''} initialContent={await file.text()} />
  </main>;
}
