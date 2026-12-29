/** قراءات «معركة الإعراب» على السيرفر (للمعلم فقط — RLS على البنك والغرف). */

import { db } from '@/lib/supabase';
import type { BattlePhase } from './types';

export type LessonReady = { id: string; title: string; grade: string; unit: string; ready: number };

/** الدروس مع عدد الأسئلة الجاهزة للمعركة (اختيار من متعدد / صح وخطأ، معتمدة، وفيها إجابة محددة). */
export async function lessonsReadyForBattle(): Promise<LessonReady[]> {
  const s = db();
  const { data: lessons } = await s
    .from('lessons')
    .select('id,title,position,courses(title,grade),units(title)')
    .order('title');
  const { data: bank } = await s
    .from('question_bank')
    .select('id,lesson_id,type,status,correct_option_position')
    .in('type', ['mcq', 'true_false'])
    .not('correct_option_position', 'is', null);

  const counts = new Map<string, number>();
  for (const row of (bank ?? []) as any[]) {
    if (row.status !== 'approved') continue;
    if (!row.lesson_id) continue;
    counts.set(row.lesson_id, (counts.get(row.lesson_id) ?? 0) + 1);
  }

  return ((lessons ?? []) as any[]).map((row) => {
    const course = Array.isArray(row.courses) ? row.courses[0] : row.courses;
    const unit = Array.isArray(row.units) ? row.units[0] : row.units;
    return {
      id: row.id as string,
      title: row.title as string,
      grade: String(course?.grade ?? ''),
      unit: String(unit?.title ?? ''),
      ready: counts.get(row.id) ?? 0,
    };
  });
}

export type RoomSummary = {
  code: string;
  title: string;
  phase: BattlePhase;
  created_at: string;
  rounds_total: number;
  players: number;
};

/** آخر الغرف — عشان المعلم يفتح مسابقة قديمة أو يشوف اللي شغال. */
export async function recentBattleRooms(limit = 10): Promise<RoomSummary[]> {
  const s = db();
  const { data } = await s
    .from('battle_rooms')
    .select('id,code,title,phase,created_at,questions')
    .order('created_at', { ascending: false })
    .limit(limit);
  const rooms = (data ?? []) as any[];
  if (!rooms.length) return [];
  const byId = new Map<string, number>();
  const { data: players } = await s.from('battle_players').select('room_id').in('room_id', rooms.map((room) => room.id));
  for (const row of (players ?? []) as any[]) {
    byId.set(row.room_id, (byId.get(row.room_id) ?? 0) + 1);
  }
  return rooms.map((room) => ({
    code: room.code as string,
    title: room.title as string,
    phase: room.phase as BattlePhase,
    created_at: room.created_at as string,
    rounds_total: Array.isArray(room.questions) ? room.questions.length : 0,
    players: byId.get(room.id as string) ?? 0,
  }));
}
