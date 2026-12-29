/** أنواع صانع الألعاب التفاعلية — مشتركة بين السيرفر والواجهة. */

export type GameKind = 'team' | 'solo' | 'wheel';

export const GAME_KINDS: Record<GameKind, { label: string; short: string; icon: string; hint: string }> = {
  team: { label: 'مسابقة فرق بكود', short: 'مسابقة فرق', icon: '⚔️', hint: 'كود على السبورة، الفصل كله بيلعب، ونتيجة لحظية للفريقين.' },
  solo: { label: 'تحدي وقت فردي', short: 'تحدي فردي', icon: '⏱️', hint: 'كل طالب بيلعب لوحده بعدّاد وقت، ونتيجته في الآخر.' },
  wheel: { label: 'عجلة أسئلة', short: 'عجلة أسئلة', icon: '🎡', hint: 'العجلة تلف على شاشة الفصل وتطلع سؤال عشوائي مع القاعدة.' },
};

export type GameQuestion = {
  prompt: string;
  options: string[];
  lesson_title?: string;
  difficulty?: string;
  hint?: string;
  correct?: number;
  explanation?: string;
  rule?: string;
};

export type SoloState = {
  kind: 'solo';
  code: string;
  title: string;
  phase: string;
  score: number;
  answered: number;
  step: number;
  total: number;
  question_seconds: number;
  seconds_left: number;
  finished: boolean;
  me: { name: string; score: number };
  question: GameQuestion | null;
};

export type SoloAnswer = {
  is_correct: boolean;
  points: number;
  score: number;
  correct_option: number;
  rule: string;
  explanation: string;
  requeued: boolean;
  finished: boolean;
};

export type WheelState = {
  kind: 'wheel';
  code: string;
  title: string;
  phase: string;
  picked_count: number;
  total: number;
  question: GameQuestion | null;
};

export type GameLookup = {
  code: string;
  kind: GameKind;
  title: string;
  phase: string;
  rounds_total: number;
  question_seconds: number;
};

export const LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و', 'ز', 'ح'];

export const tokenKey = (code: string) => `game-token:${code.toUpperCase()}`;
