export type OptionKey = 'A' | 'B' | 'C' | 'D';

export type RoomPhase = 'LOBBY' | 'QUESTION' | 'LEADERBOARD' | 'COMPLETED';

export interface QuizQuestion {
  id: string;
  prompt: string;
  topic: string;
  options: Record<OptionKey, string>;
  correctOption: OptionKey;
  timerSeconds?: number;
}

export interface AnswerRecord {
  questionId: string;
  option: OptionKey;
  isCorrect: boolean;
  pointsEarned: number;
  speedBonus: number;
  responseMs: number;
}

export interface PublicParticipant {
  id: string;
  name: string;
  score: number;
  speedBonusTotal: number;
  correctCount: number;
  answeredCount: number;
  accuracyPercent: number;
  avgResponseSeconds: number;
  currentStreak: number;
  bestStreak: number;
  rank: number;
  rankDelta: number;
  connected: boolean;
  lockedCurrentQuestion: boolean;
  currentAnswerOption?: OptionKey;
  lastAnswerResult?: AnswerRecord;
}

export interface RoomStats {
  connectedCount: number;
  lockedCurrentCount: number;
  responseRatePercent: number;
  averageAccuracyPercent: number;
  medianResponseSeconds: number;
  arenaAverageResponseSeconds: number;
}

export interface RoomSnapshot {
  code: string;
  title: string;
  hostName: string;
  maxCapacity: number;
  questionTimerSeconds: number;
  basePoints: number;
  maxSpeedBonus: number;
  streakMultiplierEnabled: boolean;
  showLeaderboardAfterRound: boolean;
  phase: RoomPhase;
  paused: boolean;
  remainingSeconds: number;
  questionStartedAt: number | null;
  questionEndsAt: number | null;
  currentQuestionIndex: number;
  totalQuestions: number;
  currentQuestion: QuizQuestion | null;
  questions: QuizQuestion[];
  participants: PublicParticipant[];
  stats: RoomStats;
  updatedAt: number;
}

export interface RoomSummary {
  code: string;
  title: string;
  hostName: string;
  phase: RoomPhase;
  maxCapacity: number;
  participantCount: number;
  totalQuestions: number;
  questionTimerSeconds: number;
  basePoints: number;
  maxSpeedBonus: number;
  currentQuestionIndex: number;
}

export type HostControlAction =
  | 'launch'
  | 'next'
  | 'pause'
  | 'resume'
  | 'end'
  | 'reset'
  | 'jump';
