import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { normAr, pct } from '../src/lib/ar';

const samples = ['لُوس أَنجلوس', 'إيمان  وآمال', 'مَدْرَسَة', 'مـــدرسه', 'على', 'يَنْطَفِئُ', '  فاعل  ', 'ٱلكتاب', ''];
describe('normAr', () => {
  it('normalizes Arabic diacritics, letter variants, and whitespace', () => {
    expect(normAr('لُوس أَنجلوس')).toBe('لوس انجلوس');
    expect(normAr('مَدْرَسَة')).toBe('مدرسه');
    expect(normAr('كِتاب')).toBe('كتاب');
    expect(normAr('آمال')).toBe('امال');
    expect(normAr('على')).toBe('علي');
    expect(normAr('  كتاب  جديد\n')).toBe('كتاب جديد');
  });
  it('matches the SQL function norm_ar on every sample', async () => {
    const db = new PGlite();
    const sql = readFileSync(join(__dirname, '../supabase/migrations/0002_functions.sql'), 'utf8');
    const m = sql.match(/create function norm_ar[\s\S]*?\$\$;/)![0];
    await db.exec(m);
    for (const s of samples) expect((await db.query<{ n: string }>('select norm_ar($1) n', [s])).rows[0].n).toBe(normAr(s));
  });
  it('pct handles zero', () => { expect(pct(1, 0)).toBe(0); expect(pct(1, 4)).toBe(25); });
});
