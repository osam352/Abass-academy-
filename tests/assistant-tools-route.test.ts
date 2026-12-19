import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * اختبار مسار أدوات المعلم /api/assistant/tools بلا شبكة حقيقية ولا قاعدة بيانات:
 * الجلسة وSupabase وGemini كلها بدائل، حتى نتحقق من الصلاحيات والحفظ ورسائل الخطأ.
 */

const LONG_TEXT = 'أهداف الدرس: أن يحدد الطالب الفاعل في الجملة الفعلية، وأن يعربه إعرابًا صحيحًا، وأن يفرق بينه وبين المفعول به من خلال أمثلة موجهة وتدريبات قصيرة متنوعة.';

const fakeDb = () => {
  const uploads: Array<{ path: string; size: number; type: string }> = [];
  const inserts: any[] = [];
  const removed: string[][] = [];
  const client = {
    storage: {
      from: () => ({
        upload: async (path: string, blob: Blob) => {
          uploads.push({ path, size: blob.size, type: blob.type });
          return { error: null };
        },
        remove: async (paths: string[]) => {
          removed.push(paths);
          return { error: null };
        }
      })
    },
    from: () => ({
      insert: (row: any) => ({
        select: () => ({
          single: async () => {
            inserts.push(row);
            return { data: { id: 'res-1' }, error: null };
          }
        })
      })
    })
  };
  return { client, uploads, inserts, removed };
};

const request = (body: any = {}) => new Request('http://localhost/api/assistant/tools', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    tool: 'infographic',
    grade: 'الصف الأول الإعدادي',
    topic: 'اسم الفاعل',
    title: 'اسم الفاعل',
    lessonContent: 'اسم الفاعل اسم مشتق يدل على من قام بالفعل.',
    ...body
  })
});

const geminiOk = (text = LONG_TEXT) => new Response(JSON.stringify({
  candidates: [{ content: { parts: [{ text }] }, finishReason: 'STOP' }]
}), { status: 200 });

describe('مسار أدوات المعلم /api/assistant/tools', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllGlobals();
    process.env.GEMINI_API_KEY = 'google-test-key';
    delete process.env.GEMINI_MODEL;
  });

  it('يرفض غير المسجلين بـ401 JSON بدل تحويل لصفحة HTML', async () => {
    vi.doMock('@/lib/auth', () => ({ session: async () => ({ user: null, profile: null }) }));
    const { POST } = await import('@/app/api/assistant/tools/route');
    const response = await POST(request());
    expect(response.status).toBe(401);
    expect((await response.json()).error).toContain('سجّل الدخول');
  });

  it('يمنع حساب الطالب بـ403 ولا يصل إلى Gemini', async () => {
    vi.doMock('@/lib/auth', () => ({ session: async () => ({ user: { id: 's1' }, profile: { role: 'student', is_active: true } }) }));
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { POST } = await import('@/app/api/assistant/tools/route');
    const response = await POST(request());
    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('يمنع الحساب غير النشط بـ401', async () => {
    vi.doMock('@/lib/auth', () => ({ session: async () => ({ user: { id: 't1' }, profile: { role: 'teacher', is_active: false } }) }));
    const { POST } = await import('@/app/api/assistant/tools/route');
    const response = await POST(request());
    expect(response.status).toBe(401);
  });

  it('يرفض أداة أو صفًا غير معروف بـ400', async () => {
    vi.doMock('@/lib/auth', () => ({ session: async () => ({ user: { id: 't1' }, profile: { role: 'teacher', is_active: true } }) }));
    const { POST } = await import('@/app/api/assistant/tools/route');
    expect((await POST(request({ tool: 'unknown' }))).status).toBe(400);
    expect((await POST(request({ grade: 'الصف العاشر' }))).status).toBe(400);
    expect((await POST(request({ topic: ' ' }))).status).toBe(400);
  });

  it('يرجع 503 عندما لا يوجد GEMINI_API_KEY', async () => {
    delete process.env.GEMINI_API_KEY;
    vi.doMock('@/lib/auth', () => ({ session: async () => ({ user: { id: 't1' }, profile: { role: 'teacher', is_active: true } }) }));
    const { POST } = await import('@/app/api/assistant/tools/route');
    const response = await POST(request());
    expect(response.status).toBe(503);
    expect((await response.json()).error).toContain('GEMINI_API_KEY');
  });

  it('يولّد ويحفظ مسودة في المكتبة بحساب المعلم', async () => {
    const { client, uploads, inserts } = fakeDb();
    vi.doMock('@/lib/auth', () => ({ session: async () => ({ user: { id: 'teacher-1' }, profile: { role: 'teacher', is_active: true } }) }));
    vi.doMock('@/lib/supabase', () => ({ db: () => client, hasEnv: () => true }));
    const fetchMock = vi.fn(async () => geminiOk());
    vi.stubGlobal('fetch', fetchMock);

    const { POST } = await import('@/app/api/assistant/tools/route');
    const response = await POST(request());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.id).toBe('res-1');
    expect(body.model).toBe('gemini-3.5-flash-lite');
    expect(body.preview).toContain('الفاعل');

    const [url, init] = fetchMock.mock.calls[0] as any;
    expect(String(url)).toContain('models/gemini-3.5-flash-lite:generateContent');
    expect(String(url)).not.toContain('key=');
    expect((init.headers as any)['x-goog-api-key']).toBe('google-test-key');
    const sent = JSON.parse(String(init.body));
    expect(sent.systemInstruction.parts[0].text).toContain('ABASS ACADEMY');
    expect(sent.systemInstruction.parts[0].text).toContain('الأستاذ أسامة عباس');
    expect(sent.contents[0].parts[0].text).toContain('<lesson_content>');
    // الأسطر الجديدة حقيقية لا حروف "\n" مكتوبة
    expect(sent.contents[0].parts[0].text).toContain('\n');

    expect(uploads).toHaveLength(1);
    expect(uploads[0].path).toMatch(/^generated\/assistant-infographic-[0-9a-f-]{36}\.md$/);
    expect(uploads[0].type).toContain('text/markdown');
    expect(inserts[0]).toMatchObject({
      kind: 'mindmap', grade: 'الصف الأول الإعدادي', status: 'draft', uploaded_by: 'teacher-1'
    });
    expect(inserts[0].file_path).toBe(uploads[0].path);
  });

  it('ينتقل للنموذج البديل عند 404 فقط', async () => {
    const { client } = fakeDb();
    vi.doMock('@/lib/auth', () => ({ session: async () => ({ user: { id: 'teacher-1' }, profile: { role: 'teacher', is_active: true } }) }));
    vi.doMock('@/lib/supabase', () => ({ db: () => client, hasEnv: () => true }));
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response('{"error":{"code":404}}', { status: 404 }))
      .mockResolvedValueOnce(geminiOk());
    vi.stubGlobal('fetch', fetchMock);

    const { POST } = await import('@/app/api/assistant/tools/route');
    const response = await POST(request());
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.model).toBe('gemini-3.1-flash-lite');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('لا يجرّب نموذجًا آخر عند خطأ مفتاح أو طلب', async () => {
    const { client } = fakeDb();
    vi.doMock('@/lib/auth', () => ({ session: async () => ({ user: { id: 'teacher-1' }, profile: { role: 'teacher', is_active: true } }) }));
    vi.doMock('@/lib/supabase', () => ({ db: () => client, hasEnv: () => true }));
    const fetchMock = vi.fn(async () => new Response('{"error":{"code":403}}', { status: 403 }));
    vi.stubGlobal('fetch', fetchMock);

    const { POST } = await import('@/app/api/assistant/tools/route');
    const response = await POST(request());
    expect(response.status).toBe(502);
    expect((await response.json()).error).toContain('GEMINI_API_KEY');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('يحوّل 429 إلى رسالة حد استخدام واضحة', async () => {
    const { client } = fakeDb();
    vi.doMock('@/lib/auth', () => ({ session: async () => ({ user: { id: 'teacher-1' }, profile: { role: 'teacher', is_active: true } }) }));
    vi.doMock('@/lib/supabase', () => ({ db: () => client, hasEnv: () => true }));
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":{"code":429}}', { status: 429 })));

    const { POST } = await import('@/app/api/assistant/tools/route');
    const response = await POST(request());
    expect(response.status).toBe(429);
    expect((await response.json()).error).toContain('حد الاستخدام');
  });

  it('لا يحفظ شيئًا عندما يكون الرد قصيرًا', async () => {
    const { client, uploads } = fakeDb();
    vi.doMock('@/lib/auth', () => ({ session: async () => ({ user: { id: 'teacher-1' }, profile: { role: 'teacher', is_active: true } }) }));
    vi.doMock('@/lib/supabase', () => ({ db: () => client, hasEnv: () => true }));
    vi.stubGlobal('fetch', vi.fn(async () => geminiOk('قصير')));

    const { POST } = await import('@/app/api/assistant/tools/route');
    const response = await POST(request());
    expect(response.status).toBe(502);
    expect(uploads).toHaveLength(0);
  });

  it('يرفض المحتوى المحجوب من النموذج بـ422', async () => {
    const { client } = fakeDb();
    vi.doMock('@/lib/auth', () => ({ session: async () => ({ user: { id: 'teacher-1' }, profile: { role: 'teacher', is_active: true } }) }));
    vi.doMock('@/lib/supabase', () => ({ db: () => client, hasEnv: () => true }));
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ promptFeedback: { blockReason: 'SAFETY' } }), { status: 200 })));

    const { POST } = await import('@/app/api/assistant/tools/route');
    const response = await POST(request());
    expect(response.status).toBe(422);
    expect((await response.json()).error).toContain('SAFETY');
  });
});

describe('الأدوات الأربع', () => {
  const cases = [
    { tool: 'infographic', kind: 'mindmap', marker: 'إنفوجرافيك' },
    { tool: 'activities', kind: 'worksheet', marker: 'أنشطة صفية' },
    { tool: 'differentiate', kind: 'worksheet', marker: 'ثلاث نسخ متدرجة' },
    { tool: 'formative', kind: 'revision', marker: 'نموذج الإجابة' }
  ];

  for (const item of cases) {
    it('تحفظ أداة ' + item.tool + ' بالنوع ' + item.kind, async () => {
      vi.resetModules();
      process.env.GEMINI_API_KEY = 'google-test-key';
      const { client, inserts } = fakeDb();
      vi.doMock('@/lib/auth', () => ({ session: async () => ({ user: { id: 'teacher-1' }, profile: { role: 'teacher', is_active: true } }) }));
      vi.doMock('@/lib/supabase', () => ({ db: () => client, hasEnv: () => true }));
      const fetchMock = vi.fn(async () => geminiOk());
      vi.stubGlobal('fetch', fetchMock);

      const { POST } = await import('@/app/api/assistant/tools/route');
      const response = await POST(request({ tool: item.tool }));
      expect(response.status).toBe(200);
      expect(inserts[0].kind).toBe(item.kind);
      expect(inserts[0].status).toBe('draft');
      const sent = JSON.parse(String((fetchMock.mock.calls[0] as any)[1]?.body));
      expect(sent.systemInstruction.parts[0].text).toContain(item.marker);
    });
  }
});
