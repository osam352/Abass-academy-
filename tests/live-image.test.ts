import { readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { callWorksheetModel } from '@/lib/worksheets/ai';
import { buildRepairText, buildUserText, systemPrompt } from '@/lib/worksheets/prompt';
import { normalizeWorksheet, parseModelJson } from '@/lib/worksheets/validate';
import { defaultMeta, defaultSettings, type GenerateRequest } from '@/lib/worksheets/types';

/** توليد حقيقي من صورة صفحة كتاب — يعمل فقط عند وجود مفتاح وصورة. */
const hasKey = Boolean(process.env.GEMINI_API_KEY || process.env.AI_GATEWAY_API_KEY);
const imagePath = process.env.LIVE_IMAGE || '/tmp/book-page.png';

describe.skipIf(!hasKey)('توليد حقيقي من صورة صفحة كتاب', () => {
  it('يقرأ الصورة وينتج ورقة صالحة من محتواها', async () => {
    process.env.WORKSHEET_AI_ENABLED = '1';
    const dataUrl = `data:image/png;base64,${readFileSync(imagePath).toString('base64')}`;
    const request: GenerateRequest = {
      meta: { ...defaultMeta(), grade: 'الصف الأول الإعدادي', branch: 'القواعد النحوية', lesson: 'اسم الفاعل' },
      settings: { ...defaultSettings(), type: 'short_quiz', count: 6, totalMarks: 12, minutes: 20, difficulty: 'mixed', kinds: ['mcq', 'true_false', 'fill_blank', 'short_answer'] },
      source: { images: [{ mime: 'image/png', dataUrl }], files: ['book-page.png'], pages: 1 },
      mode: 'full',
    };
    const started = Date.now();
    const first = await callWorksheetModel({ system: systemPrompt(), userText: buildUserText(request), images: request.source.images, maxTokens: 6000 });
    let raw: any;
    try {
      raw = parseModelJson(first.text);
    } catch (error) {
      const repair = await callWorksheetModel({ system: systemPrompt(), userText: buildRepairText(first.text, String(error)), maxTokens: 6000, temperature: 0.2 });
      raw = parseModelJson(repair.text);
    }
    const { worksheet, warnings } = normalizeWorksheet(raw, request, first.model);
    writeFileSync('/tmp/live-worksheet-image.json', JSON.stringify(worksheet, null, 1));
    console.log('model:', first.model, '| ms:', Date.now() - started, '| questions:', worksheet.questions.length, '| warnings:', warnings.join(' / ') || 'none');
    console.log('source_text:', String(raw?.source_text ?? '').slice(0, 300));
    console.log(worksheet.questions.map((question, index) => `${index + 1}. [${question.kind}] ${question.prompt} → ${question.answer} (${question.marks})`).join('\n'));
    expect(worksheet.questions.length).toBeGreaterThanOrEqual(4);
    expect(worksheet.questions.every((question) => question.answer.length > 0)).toBe(true);
    expect(worksheet.questions.reduce((sum, question) => sum + question.marks, 0)).toBe(12);
  }, 180000);
});
