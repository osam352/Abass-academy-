import { parseWorksheetPayload, toAnswerKeyMarkdown, toStudentMarkdown, toWorksheetPayload } from './markdown';
import { WORKSHEET_TYPES, type Worksheet } from './types';

export const RESOURCE_BUCKET = 'resources';

export const pathsFor = (id: string) => ({
  student: `${id}/worksheet.md`,
  key: `${id}/answer-key.md`,
  data: `${id}/worksheet-data.md`,
});

export function kindForType(type: Worksheet['settings']['type']): 'worksheet' | 'exam' | 'revision' {
  if (type === 'full_exam' || type === 'short_quiz') return 'exam';
  if (type === 'revision') return 'revision';
  return 'worksheet';
}

export function resourceTitle(worksheet: Worksheet): string {
  const title = worksheet.meta.title?.trim() || `${WORKSHEET_TYPES[worksheet.settings.type]} — ${worksheet.meta.lesson || worksheet.meta.branch}`;
  return title.slice(0, 160);
}

export function resourceDescription(worksheet: Worksheet): string {
  const marks = worksheet.questions.reduce((sum, question) => sum + question.marks, 0);
  return [
    `${WORKSHEET_TYPES[worksheet.settings.type]} — ${worksheet.meta.grade} — ${worksheet.meta.branch}`,
    worksheet.meta.lesson ? `الدرس: ${worksheet.meta.lesson}` : '',
    `${worksheet.questions.length} سؤالًا — ${Math.round(marks * 2) / 2} درجة — ${worksheet.settings.minutes} دقيقة`,
    'نموذج الإجابة محفوظ للمعلم فقط ولا يظهر للطلاب.',
  ].filter(Boolean).join(' • ').slice(0, 900);
}

export function assertWorksheet(value: any): Worksheet {
  const worksheet = value as Worksheet;
  if (!worksheet?.meta || !Array.isArray(worksheet?.questions) || !worksheet.questions.length) {
    throw new Error('بيانات الورقة غير مكتملة.');
  }
  for (const question of worksheet.questions) {
    if (!question?.prompt || !question?.answer) throw new Error('كل سؤال يحتاج نصًا وإجابة قبل الحفظ.');
  }
  if (worksheet.questions.length > 60) throw new Error('عدد الأسئلة أكبر من الحد المسموح.');
  return worksheet;
}

export type SaveResult = { id: string; created: boolean; url: string };

export async function saveWorksheet(
  supabase: any,
  { worksheet, status, id, userId }: { worksheet: Worksheet; status: 'draft' | 'published'; id?: string; userId: string }
): Promise<SaveResult> {
  const kind = kindForType(worksheet.settings.type);
  const row = {
    title: resourceTitle(worksheet),
    description: resourceDescription(worksheet),
    kind,
    grade: worksheet.meta.grade || null,
    subject: worksheet.meta.subject || 'اللغة العربية',
    status,
    uploaded_by: userId,
  };

  let resourceId = id ?? '';
  let created = false;
  if (resourceId) {
    const { data: existing, error } = await supabase.from('resources').select('id,kind').eq('id', resourceId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!existing) throw new Error('الورقة المحفوظة غير موجودة.');
    const { error: updateError } = await supabase.from('resources').update(row).eq('id', resourceId);
    if (updateError) throw new Error(updateError.message);
  } else {
    const { data: inserted, error } = await supabase.from('resources').insert(row).select('id').single();
    if (error) throw new Error(error.message);
    resourceId = String(inserted?.id ?? '');
    if (!resourceId) throw new Error('تعذر إنشاء سجل الورقة.');
    created = true;
  }

  const paths = pathsFor(resourceId);
  const uploads: Array<[string, string]> = [
    [paths.student, toStudentMarkdown(worksheet)],
    [paths.key, toAnswerKeyMarkdown(worksheet)],
    [paths.data, toWorksheetPayload(worksheet)],
  ];
  for (const [path, content] of uploads) {
    const { error } = await supabase.storage.from(RESOURCE_BUCKET).upload(path, new Blob([content], { type: 'text/markdown;charset=utf-8' }), {
      contentType: 'text/markdown',
      upsert: true,
    });
    if (error) throw new Error(`تعذر حفظ ملف الورقة: ${error.message}`);
  }

  const { error: pathError } = await supabase.from('resources').update({ file_path: paths.student }).eq('id', resourceId);
  if (pathError) throw new Error(pathError.message);

  return { id: resourceId, created, url: `/admin/worksheets/${resourceId}` };
}

export async function loadWorksheet(supabase: any, id: string): Promise<{ worksheet: Worksheet | null; resource: any }> {
  const { data: resource, error } = await supabase
    .from('resources')
    .select('id,title,description,kind,grade,subject,status,file_path,uploaded_by,created_at')
    .eq('id', id)
    .maybeSingle();
  if (error || !resource) return { worksheet: null, resource: null };
  const { data: file, error: downloadError } = await supabase.storage.from(RESOURCE_BUCKET).download(pathsFor(id).data);
  if (downloadError || !file) return { worksheet: null, resource };
  const text = await file.text();
  return { worksheet: parseWorksheetPayload(text), resource };
}
