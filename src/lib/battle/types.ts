/** أنواع «معركة الإعراب» المشتركة بين السيرفر والواجهة. */

export type BattlePhase = 'lobby' | 'question' | 'reveal' | 'ended';
export type BattleTeam = 'a' | 'b';

export const TEAMS: Record<BattleTeam, { label: string; short: string; className: string }> = {
  a: { label: 'الفريق الأحمر', short: 'أحمر', className: 'red' },
  b: { label: 'الفريق الأزرق', short: 'أزرق', className: 'blue' },
};

export type BattleQuestionView = {
  index: number;
  prompt: string;
  options: string[];
  lesson_title?: string;
  /** بيظهر بس بعد الكشف أو بعد نهاية المسابقة. */
  correct?: number;
  explanation?: string;
  /** عدد اللي اختاروا كل اختيار — بيظهر مع الكشف. */
  distribution?: number[];
};

export type BattlePlayerView = { name: string; team: BattleTeam; score: number; answered: boolean };

export type BattleMe = {
  name: string;
  team: BattleTeam;
  score: number;
  answered: boolean;
  choice: number | null;
  is_correct: boolean | null;
  points: number;
};

export type BattleState = {
  code: string;
  title: string;
  phase: BattlePhase;
  round_index: number;
  rounds_total: number;
  question_seconds: number;
  seconds_left: number;
  expired: boolean;
  question: BattleQuestionView | null;
  me: BattleMe | null;
  players: BattlePlayerView[];
  player_count: number;
  answered_count: number;
  teams: { a: { score: number; players: number }; b: { score: number; players: number } };
};

export type BattleJoinResult = { token: string; player_id: string; name: string; team: BattleTeam; code: string; phase: BattlePhase };

export type BattleAnswerResult = { ok: boolean; choice: number; is_correct: boolean; points: number; score: number };

export const PHASE_LABEL: Record<BattlePhase, string> = {
  lobby: 'غرفة الانتظار',
  question: 'السؤال مفتوح',
  reveal: 'الإجابة الصحيحة',
  ended: 'انتهت المسابقة',
};

/** مفتاح التوكن على موبايل الطالب — بيخليه يرجع لنفس اللاعب لو الصفحة اتعمل لها تحديث. */
export const tokenKey = (code: string) => `battle-token:${code.toUpperCase()}`;
