import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseModelJson, normalizeWorksheet, distributeMarks } from '@/lib/worksheets/validate';
import { buildUserText, systemPrompt } from '@/lib/worksheets/prompt';
import { toAnswerKeyMarkdown, toStudentMarkdown } from '@/lib/worksheets/markdown';
import { kindForType, resourceTitle } from '@/lib/worksheets/store';
import { defaultMeta, defaultSettings, type GenerateRequest, type Worksheet } from '@/lib/worksheets/types';

const request = (patch: Partial<GenerateRequest> = {}): GenerateRequest => ({
  meta: { ...defaultMeta(), grade: 'الصف الأول الإعدادي', lesson: 'اسم الفاعل', branch: 'القواعد النحوية' },
  settings: { ...defaultSettings(), count: 3, totalMarks: 12, kinds: ['mcq', 'true_false', 'fill_blank', 'short_answer'] },
  source: { text: 'اسم الفاعل يُصاغ من الفعل الثلاثي على وزن فاعل، مثل: كتب → كاتب.' },
  mode: 'full',
  ...patch,
});

const mcq = (prompt: string, answer: string, options = ['كاتب', 'مكتوب', 'كتابة', 'يكتب']) => ({
  kind: 'mcq', prompt, options, answer, marks: 2, explanation: 'من الفعل الثلاثي على وزن فاعل',
});

describe('parseModelJson', () => {
  it('يقرأ JSON داخل أسوار ماركداون', () => {
    const parsed = parseModelJson('```json\n{"title":"ورقة"}\n```');
    expect(parsed.title).toBe('ورقة');
  });

  it('يتجاهل النص الزائد حول الكائن', () => {
    const parsed = parseModelJson('إليك الناتج: {"title":"ورقة","questions":[]} شكرًا');
    expect(parsed.title).toBe('ورقة');
  });

  it('يصلح الفاصلة الزائدة قبل القوس', () => {
    expect(parseModelJson('{"a":1,"b":[1,2,],}').b).toEqual([1, 2]);
  });

  it('يفشل عند غياب JSON', () => {
    expect(() => parseModelJson('لا يوجد شيء')).toThrow();
  });

  it('يفشل عند JSON غير مكتمل', () => {
    expect(() => parseModelJson('{"title":"ورقة","questions":[')).toThrow();
  });
});

describe('normalizeWorksheet', () => {
  it('يستبعد سؤال الاختيار من متعدد إذا لم تكن إجابته ضمن الاختيارات', () => {
    const raw = { title: 'ورقة', questions: [mcq('اختر اسم الفاعل من «كتب»', 'كاتب'), mcq('سؤال آخر', 'غير موجود')] };
    const { worksheet, warnings } = normalizeWorksheet(raw, request(), 'test-model');
    expect(worksheet.questions).toHaveLength(1);
    expect(warnings.join(' ')).toContain('استبعاد');
  });

  it('يوحّد صح وخطأ ويكمل الفراغ ويضبط الدرجات', () => {
    const raw = {
      title: 'ورقة',
      questions: [
        mcq('اختر اسم الفاعل من «كتب»', 'كاتب'),
        { kind: 'true_false', prompt: 'اسم الفاعل من الفعل «كتب» هو كاتب.', answer: 'صحيح', marks: 3 },
        { kind: 'fill_blank', prompt: 'اسم الفاعل من الفعل «درس»', answer: 'دارس', marks: 3 },
      ],
    };
    const { worksheet } = normalizeWorksheet(raw, request(), 'test-model');
    expect(worksheet.questions.map((question) => question.kind)).toEqual(['mcq', 'true_false', 'fill_blank']);
    expect(worksheet.questions[1].answer).toBe('صح');
    expect(worksheet.questions[2].prompt).toContain('...........');
    const total = worksheet.questions.reduce((sum, question) => sum + question.marks, 0);
    expect(total).toBe(12);
  });

  it('يمنع تكرار السؤال نفسه أو إعادة صياغته', () => {
    const raw = {
      title: 'ورقة',
      questions: [
        mcq('اختر اسم الفاعل من الفعل كتب', 'كاتب'),
        mcq('اختر اسم الفاعل من الفعل كتب؟', 'كاتب'),
        { kind: 'short_answer', prompt: 'اذكر وزن اسم الفاعل من الثلاثي.', answer: 'فاعل', marks: 2 },
      ],
    };
    const { worksheet } = normalizeWorksheet(raw, request(), 'test-model');
    expect(worksheet.questions).toHaveLength(2);
  });

  it('يحترم العدد المطلوب ويقص الزائد', () => {
    const distinct = [
      'اختر اسم الفاعل من الفعل «كتب».',
      'حدّد اسم الفاعل في جملة: الطالب الكاتب مجتهد.',
      'اختر اسم الفاعل من الفعل «درس».',
      'ما اسم الفاعل من الفعل «فهم»؟',
      'اختر اسم الفاعل من الفعل «نصر».',
      'حدّد وزن اسم الفاعل من الفعل «سمع».',
    ];
    const raw = { title: 'ورقة', questions: distinct.map((prompt) => mcq(prompt, 'كاتب')) };
    const { worksheet } = normalizeWorksheet(raw, request({ settings: { ...defaultSettings(), count: 3, totalMarks: 9 } }), 'test-model');
    expect(worksheet.questions).toHaveLength(3);
  });

  it('يرفض كل الأسئلة إذا لم يكن هناك أي سؤال صالح', () => {
    expect(() => normalizeWorksheet({ title: 'ورقة', questions: [] }, request(), 'test-model')).toThrow();
  });

  it('يحتفظ بالأسئلة الناقصة كتحذير عند عدم بلوغ العدد', () => {
    const raw = { title: 'ورقة', questions: [mcq('اختر اسم الفاعل من «كتب»', 'كاتب')] };
    const { warnings } = normalizeWorksheet(raw, request(), 'test-model');
    expect(warnings.join(' ')).toContain('بدل');
  });
});

describe('distributeMarks', () => {
  it('يوزّع الدرجات لتساوي المجموع المطلوب', () => {
    const questions = [1, 1, 1].map((marks, index) => ({
      id: String(index), kind: 'short_answer' as const, prompt: 'سؤال', options: [], answer: 'ج', accepted: [], explanation: '',
      marks, difficulty: 'medium' as const, topic: '', answerLines: 1,
    }));
    const result = distributeMarks(questions, 20);
    expect(result.reduce((sum, question) => sum + question.marks, 0)).toBe(20);
  });
});

describe('الطباعة ونموذج الإجابة', () => {
  const build = (): Worksheet => normalizeWorksheet({
    title: 'ورقة عمل — اسم الفاعل',
    questions: [mcq('اختر اسم الفاعل من «كتب»', 'كاتب'), { kind: 'short_answer', prompt: 'اذكر وزن اسم الفاعل.', answer: 'فاعل', marks: 2 }],
  }, request({ settings: { ...defaultSettings(), count: 2, totalMarks: 10 } }), 'test-model').worksheet;

  it('نسخة الطالب لا تحتوي أي إجابة', () => {
    const student = toStudentMarkdown(build());
    expect(student).not.toContain('الإجابة الصحيحة');
    expect(student).not.toContain('**الإجابة:**');
    expect(student).toContain('اسم الطالب');
  });

  it('نموذج الإجابة يحتوي الإجابات وتوزيع الدرجات', () => {
    const key = toAnswerKeyMarkdown(build());
    expect(key).toContain('كاتب');
    expect(key).toContain('فاعل');
    expect(key).toContain('توزيع الدرجات');
    expect(key).toContain('نموذج الإجابة');
  });

  it('عنوان المورد ونوعه في المكتبة', () => {
    const worksheet = build();
    expect(resourceTitle(worksheet)).toContain('اسم الفاعل');
    expect(kindForType('worksheet')).toBe('worksheet');
    expect(kindForType('full_exam')).toBe('exam');
    expect(kindForType('revision')).toBe('revision');
  });
});

describe('بناء التعليمات', () => {
  it('تعليمات النظام تمنع الإجابة داخل السؤال وتطلب JSON فقط', () => {
    const system = systemPrompt();
    expect(system).toContain('JSON');
    expect(system).toContain('لا تضع الإجابة داخل نص السؤال');
  });

  it('نص الطلب يحتوي المصدر والإعدادات', () => {
    const text = buildUserText(request());
    expect(text).toContain('اسم الفاعل يُصاغ');
    expect(text).toContain('الدرجة النهائية: 12');
    expect(text).toContain('عدد الأسئلة: 3');
  });
});

describe('مسار التوليد /api/worksheets/generate', () => {
  beforeEach(() => {
    vi.resetModules();
    delete process.env.GEMINI_API_KEY;
    process.env.AI_GATEWAY_API_KEY = 'test-key';
    process.env.WORKSHEET_AI_ENABLED = '1';
  });

  const payload = {
    title: 'ورقة عمل — اسم الفاعل',
    source_text: 'اسم الفاعل يُصاغ على وزن فاعل.',
    questions: [{
      ...mcq('اختر وزن اسم الفاعل من الفعل الثلاثي', 'فاعل', ['فاعل', 'مفعول', 'فعال', 'مفعال']),
      source_quote: 'اسم الفاعل يُصاغ من الفعل الثلاثي على وزن فاعل',
      source_location: 'الصياغة',
    }],
  };

  const verifyBody = (status = 'verified') => JSON.stringify({ results: [{ index: 1, status, reason: status === 'verified' ? '' : 'المقطع لا يثبت الإجابة' }] });
  const modelResponse = (content: string) => new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });

  const buildRequest = () => new Request('http://localhost/api/worksheets/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      meta: { grade: 'الصف الأول الإعدادي', lesson: 'اسم الفاعل' },
      settings: { count: 1, totalMarks: 2, kinds: ['mcq'] },
      source: { text: 'اسم الفاعل يُصاغ من الفعل الثلاثي على وزن فاعل.' },
    }),
  });

  it('يرفض التوليد عندما تكون بوابة الذكاء الاصطناعي مقفولة', async () => {
    delete process.env.WORKSHEET_AI_ENABLED;
    vi.doMock('@/lib/auth', () => ({ session: async () => ({ user: { id: 'u1' }, profile: { role: 'teacher', is_active: true } }) }));
    const { POST } = await import('@/app/api/worksheets/generate/route');
    const response = await POST(buildRequest());
    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body.code).toBe('ai_disabled');
  });

  it('يمنع الطالب من التوليد', async () => {
    vi.doMock('@/lib/auth', () => ({ session: async () => ({ user: { id: 'u1' }, profile: { role: 'student', is_active: true } }) }));
    const { POST } = await import('@/app/api/worksheets/generate/route');
    const response = await POST(buildRequest());
    expect(response.status).toBe(403);
  });

  it('يرفض طلبًا بدون مصدر', async () => {
    vi.doMock('@/lib/auth', () => ({ session: async () => ({ user: { id: 'u1' }, profile: { role: 'teacher', is_active: true } }) }));
    const { POST } = await import('@/app/api/worksheets/generate/route');
    const request_ = new Request('http://localhost/api/worksheets/generate', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ source: { text: '   ' } }),
    });
    const response = await POST(request_);
    expect(response.status).toBe(400);
  });

  it('يولّد ورقة صالحة للمعلم مع توثيق المصدر ومراجعة الإجابة', async () => {
    vi.doMock('@/lib/auth', () => ({ session: async () => ({ user: { id: 'u1' }, profile: { role: 'teacher', is_active: true } }) }));
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(modelResponse(JSON.stringify(payload)))
      .mockResolvedValueOnce(modelResponse(verifyBody('verified')));
    vi.stubGlobal('fetch', fetchMock);
    const { POST } = await import('@/app/api/worksheets/generate/route');
    const response = await POST(buildRequest());
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.worksheet.questions).toHaveLength(1);
    expect(body.worksheet.questions[0].answer).toBe('فاعل');
    expect(body.worksheet.questions[0].sourceQuote).toContain('على وزن فاعل');
    expect(body.worksheet.questions[0].verification).toBe('verified');
    // نداء أول للتوليد + نداء ثانٍ لمراجعة الإجابات
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const sent = JSON.parse(String((fetchMock.mock.calls[0] as any)[1]?.body));
    expect(sent.messages[0].role).toBe('system');
    expect(String(sent.messages[1].content[0].text)).toContain('اسم الفاعل');
    const verifySent = JSON.parse(String((fetchMock.mock.calls[1] as any)[1]?.body));
    expect(String(verifySent.messages[0].content)).toContain('مراجع لغوي');
  });

  it('يعلّم الإجابة كغير مؤكدة لو النموذج شاف إنها مش مثبتة بالمقطع', async () => {
    vi.doMock('@/lib/auth', () => ({ session: async () => ({ user: { id: 'u1' }, profile: { role: 'teacher', is_active: true } }) }));
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(modelResponse(JSON.stringify(payload)))
      .mockResolvedValueOnce(modelResponse(verifyBody('unverified')));
    vi.stubGlobal('fetch', fetchMock);
    const { POST } = await import('@/app/api/worksheets/generate/route');
    const response = await POST(buildRequest());
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.worksheet.questions[0].verification).toBe('unverified');
    expect(String(body.warnings.join(' '))).toContain('محتاج مراجعة');
  });

  it('يعيد المحاولة عند إخراج غير صالح من النموذج', async () => {
    vi.doMock('@/lib/auth', () => ({ session: async () => ({ user: { id: 'u1' }, profile: { role: 'teacher', is_active: true } }) }));
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(modelResponse('هذا ليس JSON'))
      .mockResolvedValueOnce(modelResponse(JSON.stringify(payload)))
      .mockResolvedValueOnce(modelResponse(verifyBody('verified')));
    vi.stubGlobal('fetch', fetchMock);
    const { POST } = await import('@/app/api/worksheets/generate/route');
    const response = await POST(buildRequest());
    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('يرجع خطأ واضحًا عند فشل البوابة', async () => {
    vi.doMock('@/lib/auth', () => ({ session: async () => ({ user: { id: 'u1' }, profile: { role: 'teacher', is_active: true } }) }));
    vi.stubGlobal('fetch', vi.fn(async () => new Response('upstream down', { status: 502 })));
    const { POST } = await import('@/app/api/worksheets/generate/route');
    const response = await POST(buildRequest());
    expect([502, 503]).toContain(response.status);
    const body = await response.json();
    expect(body.error).toBeTruthy();
  });
});

describe('مزوّد Google AI Studio (Gemini)', () => {
  beforeEach(() => {
    vi.resetModules();
    delete process.env.AI_GATEWAY_API_KEY;
    delete process.env.WORKSHEET_AI_MODEL;
    process.env.GEMINI_API_KEY = 'google-test-key';
    process.env.WORKSHEET_AI_ENABLED = '1';
  });
  afterEach(() => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.WORKSHEET_AI_ENABLED;
  });

  it('يختار Google عندما يوجد مفتاح Gemini', async () => {
    const ai = await import('@/lib/worksheets/ai');
    expect(ai.aiProvider()).toBe('google');
    expect(ai.aiConfigured()).toBe(true);
    expect(ai.aiModel()).toBe('gemini-3.5-flash-lite');
  });

  it('يعمل تلقائيًا عند وجود مفتاح Gemini، ويتقفل بمفتاح إيقاف صريح', async () => {
    delete process.env.WORKSHEET_AI_ENABLED;
    const ai = await import('@/lib/worksheets/ai');
    expect(ai.aiConfigured()).toBe(true);
    process.env.WORKSHEET_AI_ENABLED = '0';
    vi.resetModules();
    const off = await import('@/lib/worksheets/ai');
    expect(off.aiConfigured()).toBe(false);
  });

  it('مقفول عند غياب أي مفتاح', async () => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.AI_GATEWAY_API_KEY;
    delete process.env.WORKSHEET_AI_ENABLED;
    vi.resetModules();
    const ai = await import('@/lib/worksheets/ai');
    expect(ai.aiConfigured()).toBe(false);
  });

  it('يبني طلب generateContent صحيحًا مع الصور ويرجع النص', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: '{"title":"ورقة","questions":[]}' }] }, finishReason: 'STOP' }],
    }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const ai = await import('@/lib/worksheets/ai');
    const result = await ai.callWorksheetModel({
      system: 'تعليمات النظام',
      userText: 'محتوى الدرس',
      images: [{ mime: 'image/jpeg', dataUrl: 'data:image/jpeg;base64,AAAA' }],
      maxTokens: 1000,
    });
    expect(result.text).toContain('"questions"');
    const [url, init] = fetchMock.mock.calls[0] as any;
    expect(String(url)).toContain('models/gemini-3.5-flash-lite:generateContent');
    expect((init.headers as any)['x-goog-api-key']).toBe('google-test-key');
    const body = JSON.parse(String(init.body));
    expect(body.systemInstruction.parts[0].text).toBe('تعليمات النظام');
    expect(body.contents[0].parts[0].text).toBe('محتوى الدرس');
    expect(body.contents[0].parts[1].inline_data.data).toBe('AAAA');
    expect(body.generationConfig.responseMimeType).toBe('application/json');
  });

  it('يحوّل 429 إلى خطأ حد طلبات واضح', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('quota', { status: 429 })));
    const ai = await import('@/lib/worksheets/ai');
    await expect(ai.callWorksheetModel({ system: 's', userText: 'u' })).rejects.toMatchObject({ code: 'rate_limited', status: 429 });
  });

  it('يبلّغ عن رفض المحتوى', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ promptFeedback: { blockReason: 'SAFETY' } }), { status: 200 })));
    const ai = await import('@/lib/worksheets/ai');
    await expect(ai.callWorksheetModel({ system: 's', userText: 'u' })).rejects.toMatchObject({ code: 'blocked' });
  });
});
