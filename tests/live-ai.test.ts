import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { callWorksheetModel } from '@/lib/worksheets/ai';
import { buildRepairText, buildUserText, systemPrompt } from '@/lib/worksheets/prompt';
import { normalizeWorksheet, parseModelJson } from '@/lib/worksheets/validate';
import { defaultMeta, defaultSettings, type GenerateRequest } from '@/lib/worksheets/types';

/**
 * اختبار حقيقي على مزوّد الذكاء الاصطناعي — يعمل فقط عند وجود مفتاح، ويُتخطّى تلقائيًا بدونه.
 * التشغيل: GEMINI_API_KEY=... WORKSHEET_AI_ENABLED=1 npx vitest run tests/live-ai.test.ts
 */
const hasKey = Boolean(process.env.GEMINI_API_KEY || process.env.AI_GATEWAY_API_KEY);

const lesson = `اسم الفاعل
اسم الفاعل اسم مشتق يدل على من قام بالفعل أو اتصف به.
يُصاغ من الفعل الثلاثي على وزن «فاعل»: كتب ← كاتب، درس ← دارس، فهم ← فاهم، نصر ← ناصر.
ويُصاغ من غير الثلاثي على وزن مضارعه مع ميم مضمومة وكسر ما قبل الآخر: اجتهد ← مُجتهِد، استخرج ← مُستخرِج، انطلق ← مُنطلِق.
يعمل اسم الفاعل عمل فعله، فيرفع الفاعل وينصب المفعول به: «الكاتبُ الدرسَ مجتهدٌ».
قد يأتي اسم الفاعل للمبالغة على أوزان مثل: فعّال (كتّاب)، ومِفعال (مِقدام)، وفعول (صبور).
أمثلة من الدرس: «العاملُ الماهرُ يُتقن عملَه»، «الماءُ أغلى من الذهب في الصحراء»، «المجتهدُ محبوبٌ».`;

const request: GenerateRequest = {
  meta: { ...defaultMeta(), grade: 'الصف الأول الإعدادي', branch: 'القواعد النحوية', lesson: 'اسم الفاعل' },
  settings: { ...defaultSettings(), type: 'worksheet', count: 8, totalMarks: 20, minutes: 30, difficulty: 'mixed', kinds: ['mcq', 'true_false', 'fill_blank', 'short_answer', 'explain'] },
  source: { text: lesson },
  mode: 'full',
};

describe.skipIf(!hasKey)('توليد حقيقي من مزوّد الذكاء الاصطناعي', () => {
  it('ينتج ورقة صالحة من نص الدرس', async () => {
    process.env.WORKSHEET_AI_ENABLED = '1';
    const first = await callWorksheetModel({ system: systemPrompt(), userText: buildUserText(request), maxTokens: 6000 });
    let raw: any;
    try {
      raw = parseModelJson(first.text);
    } catch (error) {
      const repair = await callWorksheetModel({ system: systemPrompt(), userText: buildRepairText(first.text, String(error)), temperature: 0.2, maxTokens: 6000 });
      raw = parseModelJson(repair.text);
    }
    const { worksheet, warnings } = normalizeWorksheet(raw, request, first.model);
    writeFileSync('/tmp/live-worksheet.json', JSON.stringify(worksheet, null, 1));

    console.log('model:', first.model, '| questions:', worksheet.questions.length, '| warnings:', warnings.join(' / ') || 'none');
    console.log(worksheet.questions.map((question, index) => `${index + 1}. [${question.kind}] ${question.prompt.slice(0, 90)} → ${question.answer.slice(0, 60)} (${question.marks})`).join('\n'));

    expect(worksheet.questions.length).toBeGreaterThanOrEqual(5);
    expect(worksheet.questions.every((question) => question.prompt.length > 8 && question.answer.length > 0)).toBe(true);
    const total = worksheet.questions.reduce((sum, question) => sum + question.marks, 0);
    expect(total).toBe(20);
    const prompts = worksheet.questions.map((question) => question.prompt);
    expect(new Set(prompts).size).toBe(prompts.length);
  }, 180000);
});
