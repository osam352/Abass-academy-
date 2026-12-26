#!/usr/bin/env node
/**
 * تحقق سريع من ملفات مسارات المذاكرة قبل النشر.
 * التشغيل: node scripts/validate-study-paths.mjs
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const DIR = 'src/content/study-paths';
const LEVELS = new Set(['تذكر', 'فهم', 'تطبيق', 'استنتاج']);
const MODES = new Set(['practice', 'quiz']);
const problems = [];
const files = readdirSync(DIR).filter(f => f.endsWith('.json'));

if (!files.length) problems.push('لا توجد ملفات JSON في ' + DIR);

for (const file of files) {
  const path = join(DIR, file);
  let data;
  try {
    data = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    problems.push(`${file}: JSON غير صالح (${error.message})`);
    continue;
  }
  const fail = message => problems.push(`${file}: ${message}`);

  if (!data.lessonId) fail('lessonId مطلوب');
  if (file !== `${data.lessonId}.json`) fail(`اسم الملف يجب أن يكون ${data.lessonId}.json`);
  if (!data.lessonTitle) fail('lessonTitle مطلوب');
  if (!data.passage?.paragraphs?.length) fail('passage.paragraphs فارغ');
  if (!data.explain?.blocks?.length) fail('explain.blocks فارغ');
  if (!data.explain?.vocabulary?.length) fail('explain.vocabulary فارغ');
  if (!data.workedExample?.steps?.length) fail('workedExample.steps فارغ');
  if (!data.workedExample?.answer) fail('workedExample.answer مطلوب');

  const questions = data.questions ?? [];
  if (!Array.isArray(questions) || !questions.length) fail('questions فارغ');

  const ids = new Set();
  for (const question of questions) {
    const tag = question.id || '(بدون id)';
    if (!question.id) fail('سؤال بدون id');
    if (ids.has(question.id)) fail(`id مكرر: ${question.id}`);
    ids.add(question.id);
    if (!LEVELS.has(question.level)) fail(`${tag}: level غير معروف (${question.level})`);
    if (!MODES.has(question.mode)) fail(`${tag}: mode غير معروف (${question.mode})`);
    if (!question.prompt || question.prompt.length < 8) fail(`${tag}: نص السؤال قصير`);
    if (!Array.isArray(question.options) || question.options.length < 3) fail(`${tag}: أقل من 3 اختيارات`);
    if (new Set(question.options ?? []).size !== (question.options ?? []).length) fail(`${tag}: اختيارات مكررة`);
    if (typeof question.answer !== 'number' || question.answer < 0 || question.answer >= (question.options?.length ?? 0)) {
      fail(`${tag}: answer خارج نطاق الاختيارات`);
    }
    if (!question.explanation || question.explanation.length < 20) fail(`${tag}: شرح الإجابة ناقص`);
    if (!question.source) fail(`${tag}: source مطلوب (موضع السؤال في الدرس)`);
  }

  const practice = questions.filter(q => q.mode === 'practice').length;
  const quiz = questions.filter(q => q.mode === 'quiz').length;
  if (practice < 4) fail(`أسئلة التدريب قليلة (${practice})`);
  if (quiz < 4) fail(`أسئلة الاختبار قليلة (${quiz})`);

  const registry = readFileSync(join(DIR, 'index.ts'), 'utf8');
  if (!registry.includes(data.lessonId)) fail('الدرس غير مسجل في index.ts');

  console.log(`${file}: ${questions.length} سؤالًا (تدريب ${practice} · اختبار ${quiz}) — ${[...LEVELS].map(l => `${l} ${questions.filter(q => q.level === l).length}`).join(' · ')}`);
}

if (problems.length) {
  console.error('\n✗ مشاكل:');
  for (const problem of problems) console.error(' - ' + problem);
  process.exit(1);
}
console.log('\n✓ كل ملفات المسارات سليمة');
