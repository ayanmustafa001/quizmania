import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  AnswerRecord,
  HostControlAction,
  OptionKey,
  PublicParticipant,
  QuizQuestion,
  RoomPhase,
  RoomSnapshot,
  RoomStats,
  RoomSummary,
} from './src/types.ts';

interface StoredParticipant {
  id: string;
  name: string;
  joinedAt: number;
  score: number;
  speedBonusTotal: number;
  correctCount: number;
  answeredCount: number;
  currentStreak: number;
  bestStreak: number;
  totalResponseMs: number;
  rankDelta: number;
  connected: boolean;
  answers: Record<string, AnswerRecord>;
}

interface StoredRoom {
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
  questions: QuizQuestion[];
  participants: Record<string, StoredParticipant>;
  updatedAt: number;
}

interface StoreFile {
  featuredCode: string;
  rooms: Record<string, StoredRoom>;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, '.data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

function createFeaturedQuestions(): QuizQuestion[] {
  return [
    {
      id: 'q1',
      topic: 'Global Networking',
      prompt: 'Which DNS routing policy directs traffic to the endpoint with the lowest network round-trip latency for each user?',
      options: {
        A: 'Weighted round-robin routing',
        B: 'Latency-based Anycast routing',
        C: 'Failover active-passive routing',
        D: 'Simple single-record resolution',
      },
      correctOption: 'B',
      timerSeconds: 20,
    },
    {
      id: 'q2',
      topic: 'Consensus & State',
      prompt: 'In the Raft consensus algorithm, what prevents two split-vote candidates from stalling leader election indefinitely?',
      options: {
        A: 'Randomized election timeouts per node',
        B: 'Global NTP clock synchronization',
        C: 'Fixed round-robin leader rotation',
        D: 'Manual operator quorum override',
      },
      correctOption: 'A',
      timerSeconds: 20,
    },
    {
      id: 'q3',
      topic: 'Caching & Edge',
      prompt: 'Which cache eviction policy combines frequency and recency without suffering from sequential scan pollution?',
      options: {
        A: 'First-In First-Out (FIFO)',
        B: 'Strict Least Recently Used (LRU)',
        C: 'W-TinyLFU with segmented queues',
        D: 'Random uniform eviction',
      },
      correctOption: 'C',
      timerSeconds: 20,
    },
    {
      id: 'q4',
      topic: 'API Resilience',
      prompt: 'What is the primary goal of adding jitter to exponential backoff when retrying failed downstream RPC calls?',
      options: {
        A: 'Compressing HTTP/2 header frames',
        B: 'Spreading retry spikes to prevent thundering herds',
        C: 'Bypassing TLS handshake validation',
        D: 'Guaranteeing exactly-once delivery',
      },
      correctOption: 'B',
      timerSeconds: 20,
    },
    {
      id: 'q5',
      topic: 'Containers & Orchestration',
      prompt: 'In Kubernetes, which probe determines whether a running pod should be removed from Service load-balancer endpoints?',
      options: {
        A: 'Liveness probe',
        B: 'Startup probe',
        C: 'Readiness probe',
        D: 'PreStop lifecycle hook',
      },
      correctOption: 'C',
      timerSeconds: 20,
    },
    {
      id: 'q6',
      topic: 'Event Streaming',
      prompt: 'How do partitioned message brokers preserve strict per-entity event ordering while scaling consumer throughput?',
      options: {
        A: 'Routing events by hashing entity key to a single partition',
        B: 'Broadcasting every event to all consumer groups',
        C: 'Polling messages without consumer offsets',
        D: 'Using random partition assignment per message',
      },
      correctOption: 'A',
      timerSeconds: 20,
    },
    {
      id: 'q7',
      topic: 'Zero Trust Security',
      prompt: 'Which mechanism ensures workload-to-workload authentication without embedding long-lived static secrets in containers?',
      options: {
        A: 'Shared symmetric API keys in environment files',
        B: 'Short-lived SPIFFE X.509 SVID certificates via mTLS',
        C: 'IP allowlisting on public NAT gateways',
        D: 'Base64-encoded service headers',
      },
      correctOption: 'B',
      timerSeconds: 20,
    },
    {
      id: 'q8',
      topic: 'Distributed Systems',
      prompt: 'Under the CAP theorem, when a network partition occurs, a distributed datastore must choose between which two guarantees?',
      options: {
        A: 'Durability and Elasticity',
        B: 'Linearizable Consistency and High Availability',
        C: 'Compression and Encryption',
        D: 'Throughput and Schema Validation',
      },
      correctOption: 'B',
      timerSeconds: 20,
    },
    {
      id: 'q9',
      topic: 'Distributed Systems',
      prompt: 'Which partitioning strategy prevents hot-spot keys when scaling a write-heavy time-series database?',
      options: {
        A: 'Range partitioning strictly by UTC timestamp',
        B: 'Compound key with salted hash prefix + time bucket',
        C: 'Single-leader replication with synchronous read replicas',
        D: 'Round-robin writes without secondary indexing',
      },
      correctOption: 'B',
      timerSeconds: 20,
    },
    {
      id: 'q10',
      topic: 'Payment Systems',
      prompt: 'Why do distributed payment APIs require clients to send a unique idempotency key on mutating POST requests?',
      options: {
        A: 'To bypass database transaction isolation levels',
        B: 'To safely deduplicate network retries without double-charging',
        C: 'To encrypt cardholder fields at the edge proxy',
        D: 'To skip TLS certificate verification on mobile clients',
      },
      correctOption: 'B',
      timerSeconds: 25,
    },
    {
      id: 'q11',
      topic: 'Observability',
      prompt: 'Which telemetry primitive ties together microservice spans across async queues and HTTP boundaries into one request timeline?',
      options: {
        A: 'W3C Trace Context traceparent propagation',
        B: 'Per-host CPU load averages',
        C: 'Static log file rotation intervals',
        D: 'TCP window size histograms',
      },
      correctOption: 'A',
      timerSeconds: 20,
    },
    {
      id: 'q12',
      topic: 'Database Internals',
      prompt: 'Why do LSM-tree storage engines deliver significantly higher write throughput than traditional in-place B-trees?',
      options: {
        A: 'They disable write-ahead logging completely',
        B: 'They append mutations sequentially to memtables and SSTables',
        C: 'They store all indexes solely in browser cookies',
        D: 'They eliminate compaction across disk tiers',
      },
      correctOption: 'B',
      timerSeconds: 20,
    },
    {
      id: 'q13',
      topic: 'Load Balancing',
      prompt: 'Which consistent hashing refinement minimizes load variance across backend nodes when a server joins or leaves?',
      options: {
        A: 'Single-slot modulo hashing',
        B: 'Virtual nodes (vnodes) with bounded load',
        C: 'Sticky DNS A-record caching',
        D: 'Sequential IP address sorting',
      },
      correctOption: 'B',
      timerSeconds: 20,
    },
    {
      id: 'q14',
      topic: 'Serverless & Edge',
      prompt: 'What technique reduces cold-start latency for latency-sensitive serverless functions without maintaining full idle VMs?',
      options: {
        A: 'Snapshot-and-restore microVM memory pre-warming',
        B: 'Recompiling dependencies on every invocation',
        C: 'Increasing container image layers above 4 GB',
        D: 'Disabling HTTP keep-alive connections',
      },
      correctOption: 'A',
      timerSeconds: 20,
    },
    {
      id: 'q15',
      topic: 'Multi-Region Architecture',
      prompt: 'Which replication model enables low-latency local writes across continents while resolving concurrent updates deterministically?',
      options: {
        A: 'Single cold-standby backup archive',
        B: 'Active-active multi-region with CRDTs or vector clocks',
        C: 'Two-phase commit across synchronous transoceanic locks',
        D: 'Nightly batch CSV export and merge',
      },
      correctOption: 'B',
      timerSeconds: 20,
    },
  ];
}

function createSeededParticipants(): Record<string, StoredParticipant> {
  const seedList: Array<{
    id: string;
    name: string;
    score: number;
    speedBonusTotal: number;
    correctCount: number;
    answeredCount: number;
    currentStreak: number;
    bestStreak: number;
    avgMs: number;
    rankDelta: number;
  }> = [
    { id: 'seed-priya', name: 'Priya Nair', score: 9840, speedBonusTotal: 1840, correctCount: 8, answeredCount: 8, currentStreak: 6, bestStreak: 6, avgMs: 3400, rankDelta: 0 },
    { id: 'seed-marcus', name: 'Marcus Vance', score: 9520, speedBonusTotal: 1520, correctCount: 8, answeredCount: 8, currentStreak: 4, bestStreak: 5, avgMs: 4100, rankDelta: 1 },
    { id: 'seed-elena', name: 'Elena Rostova', score: 9110, speedBonusTotal: 2110, correctCount: 7, answeredCount: 8, currentStreak: 3, bestStreak: 4, avgMs: 3900, rankDelta: -1 },
    { id: 'seed-devon', name: 'Devon Brooks', score: 8890, speedBonusTotal: 1890, correctCount: 7, answeredCount: 8, currentStreak: 2, bestStreak: 4, avgMs: 4600, rankDelta: 2 },
    { id: 'seed-sora', name: 'Sora Takahashi', score: 8610, speedBonusTotal: 1610, correctCount: 7, answeredCount: 8, currentStreak: 3, bestStreak: 3, avgMs: 4200, rankDelta: 0 },
    { id: 'seed-liam', name: "Liam O'Connor", score: 8140, speedBonusTotal: 1140, correctCount: 7, answeredCount: 8, currentStreak: 1, bestStreak: 3, avgMs: 5300, rankDelta: -2 },
    { id: 'seed-amara', name: 'Amara Okafor', score: 7850, speedBonusTotal: 1850, correctCount: 6, answeredCount: 8, currentStreak: 2, bestStreak: 3, avgMs: 4900, rankDelta: 1 },
    { id: 'seed-lucas', name: 'Lucas Meyer', score: 7420, speedBonusTotal: 1420, correctCount: 6, answeredCount: 8, currentStreak: 1, bestStreak: 2, avgMs: 5700, rankDelta: -1 },
  ];

  const now = Date.now();
  const result: Record<string, StoredParticipant> = {};
  seedList.forEach((item, index) => {
    result[item.id] = {
      id: item.id,
      name: item.name,
      joinedAt: now - (seedList.length - index) * 45000,
      score: item.score,
      speedBonusTotal: item.speedBonusTotal,
      correctCount: item.correctCount,
      answeredCount: item.answeredCount,
      currentStreak: item.currentStreak,
      bestStreak: item.bestStreak,
      totalResponseMs: item.avgMs * item.answeredCount,
      rankDelta: item.rankDelta,
      connected: true,
      answers: {},
    };
  });
  return result;
}

function createInitialStore(): StoreFile {
  const featuredCode = 'QA-4829';
  const featuredRoom: StoredRoom = {
    code: featuredCode,
    title: 'Global Cloud Architecture Cup',
    hostName: 'Alex Rivera',
    maxCapacity: 500,
    questionTimerSeconds: 20,
    basePoints: 1000,
    maxSpeedBonus: 500,
    streakMultiplierEnabled: true,
    showLeaderboardAfterRound: true,
    phase: 'LOBBY',
    paused: false,
    remainingSeconds: 20,
    questionStartedAt: null,
    questionEndsAt: null,
    currentQuestionIndex: 0,
    questions: createFeaturedQuestions(),
    participants: createSeededParticipants(),
    updatedAt: Date.now(),
  };

  return {
    featuredCode,
    rooms: {
      [featuredCode]: featuredRoom,
    },
  };
}

function loadStore(): StoreFile {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as StoreFile;
      if (parsed && parsed.rooms && parsed.featuredCode && parsed.rooms[parsed.featuredCode]) {
        // Ensure active timers don't start stale across process restarts
        for (const room of Object.values(parsed.rooms)) {
          if (room.phase === 'QUESTION' && room.questionEndsAt && room.questionEndsAt < Date.now()) {
            room.remainingSeconds = 0;
          }
        }
        return parsed;
      }
    }
  } catch (err) {
    console.error('Failed to load store.json, recreating initial store:', err);
  }
  const initial = createInitialStore();
  saveStoreSync(initial);
  return initial;
}

function saveStoreSync(data: StoreFile): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to save store.json:', err);
  }
}

let saveTimer: NodeJS.Timeout | null = null;
function scheduleSave(data: StoreFile): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveStoreSync(data);
    saveTimer = null;
  }, 400);
}

const store = loadStore();

function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
}

function generateRoomCode(): string {
  for (let i = 0; i < 30; i++) {
    const num = Math.floor(1000 + Math.random() * 9000);
    const candidate = `QA-${num}`;
    if (!store.rooms[candidate]) return candidate;
  }
  return `QA-${Date.now().toString().slice(-4)}`;
}

function computeRankedParticipants(room: StoredRoom): PublicParticipant[] {
  const currentQ = room.questions[room.currentQuestionIndex] ?? null;
  const list = Object.values(room.participants);

  const sorted = [...list].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
    const avgA = a.answeredCount > 0 ? a.totalResponseMs / a.answeredCount : 999999;
    const avgB = b.answeredCount > 0 ? b.totalResponseMs / b.answeredCount : 999999;
    if (avgA !== avgB) return avgA - avgB;
    return a.joinedAt - b.joinedAt;
  });

  return sorted.map((p, index) => {
    const accuracyPercent =
      p.answeredCount > 0 ? Math.round((p.correctCount / p.answeredCount) * 1000) / 10 : 0;
    const avgResponseSeconds =
      p.answeredCount > 0 ? Math.round((p.totalResponseMs / p.answeredCount / 1000) * 10) / 10 : 0;
    const currentAns = currentQ ? p.answers[currentQ.id] : undefined;

    return {
      id: p.id,
      name: p.name,
      score: p.score,
      speedBonusTotal: p.speedBonusTotal,
      correctCount: p.correctCount,
      answeredCount: p.answeredCount,
      accuracyPercent,
      avgResponseSeconds,
      currentStreak: p.currentStreak,
      bestStreak: p.bestStreak,
      rank: index + 1,
      rankDelta: p.rankDelta,
      connected: p.connected,
      lockedCurrentQuestion: Boolean(currentAns),
      currentAnswerOption: currentAns?.option,
      lastAnswerResult: currentAns,
    };
  });
}

function computeStats(room: StoredRoom, ranked: PublicParticipant[]): RoomStats {
  const connectedCount = ranked.filter((p) => p.connected).length;
  const lockedCurrentCount = ranked.filter((p) => p.lockedCurrentQuestion).length;
  const responseRatePercent =
    connectedCount > 0 ? Math.round((lockedCurrentCount / connectedCount) * 1000) / 10 : 0;

  const answeredPlayers = ranked.filter((p) => p.answeredCount > 0);
  const averageAccuracyPercent =
    answeredPlayers.length > 0
      ? Math.round(
          (answeredPlayers.reduce((sum, p) => sum + p.accuracyPercent, 0) / answeredPlayers.length) *
            10,
        ) / 10
      : 0;

  const responseTimes = answeredPlayers
    .map((p) => p.avgResponseSeconds)
    .filter((v) => v > 0)
    .sort((a, b) => a - b);

  let medianResponseSeconds = 0;
  if (responseTimes.length > 0) {
    const mid = Math.floor(responseTimes.length / 2);
    medianResponseSeconds =
      responseTimes.length % 2 !== 0
        ? responseTimes[mid]
        : Math.round(((responseTimes[mid - 1] + responseTimes[mid]) / 2) * 10) / 10;
  }

  const arenaAverageResponseSeconds =
    responseTimes.length > 0
      ? Math.round((responseTimes.reduce((s, v) => s + v, 0) / responseTimes.length) * 10) / 10
      : 0;

  return {
    connectedCount,
    lockedCurrentCount,
    responseRatePercent,
    averageAccuracyPercent,
    medianResponseSeconds,
    arenaAverageResponseSeconds,
  };
}

function buildRoomSnapshot(room: StoredRoom): RoomSnapshot {
  const participants = computeRankedParticipants(room);
  const stats = computeStats(room, participants);
  const currentQuestion = room.questions[room.currentQuestionIndex] ?? null;

  let remainingSeconds = room.remainingSeconds;
  if (room.phase === 'QUESTION' && !room.paused && room.questionEndsAt) {
    remainingSeconds = Math.max(0, Math.ceil((room.questionEndsAt - Date.now()) / 1000));
  }

  return {
    code: room.code,
    title: room.title,
    hostName: room.hostName,
    maxCapacity: room.maxCapacity,
    questionTimerSeconds: room.questionTimerSeconds,
    basePoints: room.basePoints,
    maxSpeedBonus: room.maxSpeedBonus,
    streakMultiplierEnabled: room.streakMultiplierEnabled,
    showLeaderboardAfterRound: room.showLeaderboardAfterRound,
    phase: room.phase,
    paused: room.paused,
    remainingSeconds,
    questionStartedAt: room.questionStartedAt,
    questionEndsAt: room.questionEndsAt,
    currentQuestionIndex: room.currentQuestionIndex,
    totalQuestions: room.questions.length,
    currentQuestion,
    questions: room.questions,
    participants,
    stats,
    updatedAt: room.updatedAt,
  };
}

function buildRoomSummary(room: StoredRoom): RoomSummary {
  const participantCount = Object.values(room.participants).filter((p) => p.connected).length;
  return {
    code: room.code,
    title: room.title,
    hostName: room.hostName,
    phase: room.phase,
    maxCapacity: room.maxCapacity,
    participantCount,
    totalQuestions: room.questions.length,
    questionTimerSeconds: room.questionTimerSeconds,
    basePoints: room.basePoints,
    maxSpeedBonus: room.maxSpeedBonus,
    currentQuestionIndex: room.currentQuestionIndex,
  };
}

// WebSocket Client Registry
interface ClientMeta {
  ws: WebSocket;
  roomCode: string;
  participantId?: string;
}

const wsClients = new Set<ClientMeta>();

function broadcastRoom(code: string): void {
  const room = store.rooms[code];
  if (!room) return;
  const snapshot = buildRoomSnapshot(room);
  const payload = JSON.stringify({ type: 'room:state', room: snapshot });

  for (const client of wsClients) {
    if (client.roomCode === code && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(payload);
    }
  }
}

function startQuestionPhase(room: StoredRoom, index: number): void {
  if (room.questions.length === 0) return;
  const clamped = Math.max(0, Math.min(index, room.questions.length - 1));
  const q = room.questions[clamped];
  const duration = q.timerSeconds ?? room.questionTimerSeconds;
  const now = Date.now();
  room.currentQuestionIndex = clamped;
  room.phase = 'QUESTION';
  room.paused = false;
  room.remainingSeconds = duration;
  room.questionStartedAt = now;
  room.questionEndsAt = now + duration * 1000;
  room.updatedAt = now;
}

function applyHostControl(room: StoredRoom, action: HostControlAction, questionIndex?: number): void {
  const now = Date.now();
  switch (action) {
    case 'launch': {
      startQuestionPhase(room, 0);
      break;
    }
    case 'jump': {
      const targetIdx = typeof questionIndex === 'number' ? questionIndex : room.currentQuestionIndex;
      startQuestionPhase(room, targetIdx);
      break;
    }
    case 'next': {
      if (room.phase === 'LOBBY') {
        startQuestionPhase(room, 0);
      } else if (room.phase === 'QUESTION') {
        if (room.showLeaderboardAfterRound && room.currentQuestionIndex < room.questions.length - 1) {
          room.phase = 'LEADERBOARD';
          room.paused = false;
          room.remainingSeconds = 0;
          room.questionEndsAt = null;
        } else if (room.currentQuestionIndex < room.questions.length - 1) {
          startQuestionPhase(room, room.currentQuestionIndex + 1);
        } else {
          room.phase = 'COMPLETED';
          room.paused = false;
          room.remainingSeconds = 0;
          room.questionEndsAt = null;
        }
      } else if (room.phase === 'LEADERBOARD') {
        if (room.currentQuestionIndex < room.questions.length - 1) {
          startQuestionPhase(room, room.currentQuestionIndex + 1);
        } else {
          room.phase = 'COMPLETED';
          room.paused = false;
        }
      } else if (room.phase === 'COMPLETED') {
        startQuestionPhase(room, 0);
      }
      room.updatedAt = now;
      break;
    }
    case 'pause': {
      if (room.phase === 'QUESTION' && !room.paused && room.questionEndsAt) {
        room.remainingSeconds = Math.max(0, Math.ceil((room.questionEndsAt - now) / 1000));
        room.paused = true;
        room.questionEndsAt = null;
        room.updatedAt = now;
      }
      break;
    }
    case 'resume': {
      if (room.phase === 'QUESTION' && room.paused) {
        const secs = Math.max(1, room.remainingSeconds);
        room.paused = false;
        room.questionStartedAt = now - ((room.questions[room.currentQuestionIndex]?.timerSeconds ?? room.questionTimerSeconds) - secs) * 1000;
        room.questionEndsAt = now + secs * 1000;
        room.updatedAt = now;
      }
      break;
    }
    case 'end': {
      room.phase = 'COMPLETED';
      room.paused = false;
      room.remainingSeconds = 0;
      room.questionEndsAt = null;
      room.updatedAt = now;
      break;
    }
    case 'reset': {
      room.phase = 'LOBBY';
      room.paused = false;
      room.currentQuestionIndex = 0;
      room.remainingSeconds = room.questionTimerSeconds;
      room.questionStartedAt = null;
      room.questionEndsAt = null;
      for (const p of Object.values(room.participants)) {
        if (!p.id.startsWith('seed-')) {
          p.score = 0;
          p.speedBonusTotal = 0;
          p.correctCount = 0;
          p.answeredCount = 0;
          p.currentStreak = 0;
          p.bestStreak = 0;
          p.totalResponseMs = 0;
          p.rankDelta = 0;
          p.answers = {};
        }
      }
      room.updatedAt = now;
      break;
    }
  }
  scheduleSave(store);
  broadcastRoom(room.code);
}

function submitAnswer(
  room: StoredRoom,
  participantId: string,
  option: OptionKey,
): { ok: boolean; error?: string; record?: AnswerRecord } {
  const participant = room.participants[participantId];
  if (!participant) {
    return { ok: false, error: 'Participant not found in this room.' };
  }
  if (room.phase !== 'QUESTION') {
    return { ok: false, error: 'Question is not currently active.' };
  }
  const currentQ = room.questions[room.currentQuestionIndex];
  if (!currentQ) {
    return { ok: false, error: 'Active question not found.' };
  }
  if (participant.answers[currentQ.id]) {
    return { ok: true, record: participant.answers[currentQ.id] };
  }

  // Capture prior rank for delta computation
  const beforeRanks = new Map<string, number>();
  computeRankedParticipants(room).forEach((p) => beforeRanks.set(p.id, p.rank));

  const now = Date.now();
  const durationSeconds = currentQ.timerSeconds ?? room.questionTimerSeconds;
  const totalMs = Math.max(1000, durationSeconds * 1000);
  const elapsedMs = room.questionStartedAt ? Math.max(200, Math.min(totalMs, now - room.questionStartedAt)) : 3500;
  const remainingRatio = Math.max(0, Math.min(1, (totalMs - elapsedMs) / totalMs));

  const isCorrect = option === currentQ.correctOption;
  let pointsEarned = 0;
  let speedBonus = 0;

  if (isCorrect) {
    participant.currentStreak += 1;
    participant.bestStreak = Math.max(participant.bestStreak, participant.currentStreak);
    participant.correctCount += 1;

    const streakMultiplier = room.streakMultiplierEnabled
      ? Math.min(1.5, 1 + Math.max(0, participant.currentStreak - 1) * 0.1)
      : 1;

    speedBonus = Math.round(room.maxSpeedBonus * remainingRatio);
    pointsEarned = Math.round((room.basePoints + speedBonus) * streakMultiplier);
    participant.score += pointsEarned;
    participant.speedBonusTotal += speedBonus;
  } else {
    participant.currentStreak = 0;
  }

  participant.answeredCount += 1;
  participant.totalResponseMs += elapsedMs;

  const record: AnswerRecord = {
    questionId: currentQ.id,
    option,
    isCorrect,
    pointsEarned,
    speedBonus,
    responseMs: elapsedMs,
  };
  participant.answers[currentQ.id] = record;

  // Update rankDelta
  const afterRanked = computeRankedParticipants(room);
  for (const p of afterRanked) {
    const prevRank = beforeRanks.get(p.id) ?? p.rank;
    const stored = room.participants[p.id];
    if (stored) {
      stored.rankDelta = prevRank - p.rank;
    }
  }

  room.updatedAt = now;
  scheduleSave(store);
  broadcastRoom(room.code);
  return { ok: true, record };
}

// Authoritative server tick for active countdowns
setInterval(() => {
  const now = Date.now();
  for (const room of Object.values(store.rooms)) {
    if (room.phase === 'QUESTION' && !room.paused && room.questionEndsAt) {
      const remaining = Math.max(0, Math.ceil((room.questionEndsAt - now) / 1000));
      if (remaining !== room.remainingSeconds) {
        room.remainingSeconds = remaining;
        if (remaining <= 0) {
          // Time expired -> transition to Leaderboard or Completed
          if (room.currentQuestionIndex >= room.questions.length - 1) {
            room.phase = 'COMPLETED';
          } else if (room.showLeaderboardAfterRound) {
            room.phase = 'LEADERBOARD';
          } else {
            startQuestionPhase(room, room.currentQuestionIndex + 1);
            scheduleSave(store);
            broadcastRoom(room.code);
            continue;
          }
          room.questionEndsAt = null;
          room.updatedAt = now;
          scheduleSave(store);
        }
        broadcastRoom(room.code);
      }
    }
  }
}, 500);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, featuredCode: store.featuredCode });
  });

  app.get('/api/rooms', (_req, res) => {
    const rooms = Object.values(store.rooms)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map(buildRoomSummary);
    res.json({ featuredCode: store.featuredCode, rooms });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = normalizeCode(req.params.code);
    const room = store.rooms[code];
    if (!room) {
      res.status(404).json({ error: `Competition code "${code}" not found.` });
      return;
    }
    res.json({ room: buildRoomSnapshot(room) });
  });

  app.post('/api/rooms', (req, res) => {
    const titleInput = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const hostInput = typeof req.body?.hostName === 'string' ? req.body.hostName.trim() : '';
    const code = generateRoomCode();
    const now = Date.now();

    const newRoom: StoredRoom = {
      code,
      title: titleInput || 'Untitled Live Competition',
      hostName: hostInput || 'Quiz Host',
      maxCapacity: 500,
      questionTimerSeconds: 20,
      basePoints: 1000,
      maxSpeedBonus: 500,
      streakMultiplierEnabled: true,
      showLeaderboardAfterRound: true,
      phase: 'LOBBY',
      paused: false,
      remainingSeconds: 20,
      questionStartedAt: null,
      questionEndsAt: null,
      currentQuestionIndex: 0,
      questions: [
        {
          id: `q-${now}-1`,
          topic: 'General Knowledge',
          prompt: 'Which HTTP status code indicates that a resource has been permanently moved to a new URI?',
          options: {
            A: '301 Moved Permanently',
            B: '302 Found',
            C: '304 Not Modified',
            D: '410 Gone',
          },
          correctOption: 'A',
          timerSeconds: 20,
        },
        {
          id: `q-${now}-2`,
          topic: 'Web Architecture',
          prompt: 'Which transport protocol upgrade enables bidirectional full-duplex messaging over a single TCP connection?',
          options: {
            A: 'Server-Sent Events',
            B: 'WebSockets (RFC 6455)',
            C: 'HTTP Long Polling',
            D: 'Multicast UDP',
          },
          correctOption: 'B',
          timerSeconds: 20,
        },
      ],
      participants: {},
      updatedAt: now,
    };

    store.rooms[code] = newRoom;
    scheduleSave(store);
    res.status(201).json({ room: buildRoomSnapshot(newRoom) });
  });

  app.patch('/api/rooms/:code', (req, res) => {
    const code = normalizeCode(req.params.code);
    const room = store.rooms[code];
    if (!room) {
      res.status(404).json({ error: `Room "${code}" not found.` });
      return;
    }

    const body = req.body ?? {};
    if (typeof body.title === 'string' && body.title.trim()) {
      room.title = body.title.trim().slice(0, 120);
    }
    if (typeof body.hostName === 'string' && body.hostName.trim()) {
      room.hostName = body.hostName.trim().slice(0, 80);
    }
    if (typeof body.maxCapacity === 'number' && [100, 250, 500].includes(body.maxCapacity)) {
      room.maxCapacity = body.maxCapacity;
    }
    if (typeof body.questionTimerSeconds === 'number' && [15, 20, 25, 30].includes(body.questionTimerSeconds)) {
      room.questionTimerSeconds = body.questionTimerSeconds;
      if (room.phase === 'LOBBY') {
        room.remainingSeconds = body.questionTimerSeconds;
      }
    }
    if (typeof body.basePoints === 'number' && body.basePoints >= 100 && body.basePoints <= 10000) {
      room.basePoints = Math.round(body.basePoints);
    }
    if (typeof body.maxSpeedBonus === 'number' && body.maxSpeedBonus >= 0 && body.maxSpeedBonus <= 5000) {
      room.maxSpeedBonus = Math.round(body.maxSpeedBonus);
    }
    if (typeof body.streakMultiplierEnabled === 'boolean') {
      room.streakMultiplierEnabled = body.streakMultiplierEnabled;
    }
    if (typeof body.showLeaderboardAfterRound === 'boolean') {
      room.showLeaderboardAfterRound = body.showLeaderboardAfterRound;
    }
    if (Array.isArray(body.questions) && body.questions.length > 0) {
      room.questions = body.questions.slice(0, 50).map((q: QuizQuestion, idx: number) => ({
        id: typeof q.id === 'string' && q.id ? q.id : `q-${Date.now()}-${idx}`,
        prompt: String(q.prompt || '').trim().slice(0, 400) || `Question ${idx + 1}`,
        topic: String(q.topic || 'General').trim().slice(0, 60) || 'General',
        options: {
          A: String(q.options?.A || 'Option A').trim().slice(0, 200),
          B: String(q.options?.B || 'Option B').trim().slice(0, 200),
          C: String(q.options?.C || 'Option C').trim().slice(0, 200),
          D: String(q.options?.D || 'Option D').trim().slice(0, 200),
        },
        correctOption: (['A', 'B', 'C', 'D'].includes(q.correctOption) ? q.correctOption : 'A') as OptionKey,
        timerSeconds: typeof q.timerSeconds === 'number' ? Math.max(10, Math.min(60, q.timerSeconds)) : room.questionTimerSeconds,
      }));
      if (room.currentQuestionIndex >= room.questions.length) {
        room.currentQuestionIndex = Math.max(0, room.questions.length - 1);
      }
    }

    room.updatedAt = Date.now();
    scheduleSave(store);
    broadcastRoom(room.code);
    res.json({ room: buildRoomSnapshot(room) });
  });

  app.post('/api/rooms/:code/join', (req, res) => {
    const code = normalizeCode(req.params.code);
    const room = store.rooms[code];
    if (!room) {
      res.status(404).json({ error: `Room "${code}" does not exist. Check the code and try again.` });
      return;
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 40) : '';
    if (!name) {
      res.status(400).json({ error: 'Please enter a display name.' });
      return;
    }

    const existingId = typeof req.body?.participantId === 'string' ? req.body.participantId : '';
    let participant = existingId ? room.participants[existingId] : undefined;

    if (!participant) {
      const currentCount = Object.values(room.participants).filter((p) => p.connected).length;
      if (currentCount >= room.maxCapacity) {
        res.status(409).json({ error: 'This competition arena has reached maximum capacity.' });
        return;
      }

      const id = `p-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      participant = {
        id,
        name,
        joinedAt: Date.now(),
        score: 0,
        speedBonusTotal: 0,
        correctCount: 0,
        answeredCount: 0,
        currentStreak: 0,
        bestStreak: 0,
        totalResponseMs: 0,
        rankDelta: 0,
        connected: true,
        answers: {},
      };
      room.participants[id] = participant;
    } else {
      participant.name = name;
      participant.connected = true;
    }

    room.updatedAt = Date.now();
    scheduleSave(store);
    broadcastRoom(room.code);

    const snapshot = buildRoomSnapshot(room);
    const publicParticipant = snapshot.participants.find((p) => p.id === participant!.id)!;
    res.json({ participant: publicParticipant, room: snapshot });
  });

  app.post('/api/rooms/:code/control', (req, res) => {
    const code = normalizeCode(req.params.code);
    const room = store.rooms[code];
    if (!room) {
      res.status(404).json({ error: `Room "${code}" not found.` });
      return;
    }
    const action = req.body?.action as HostControlAction;
    if (!['launch', 'next', 'pause', 'resume', 'end', 'reset', 'jump'].includes(action)) {
      res.status(400).json({ error: 'Invalid host control action.' });
      return;
    }
    applyHostControl(room, action, req.body?.questionIndex);
    res.json({ room: buildRoomSnapshot(room) });
  });

  app.post('/api/rooms/:code/answer', (req, res) => {
    const code = normalizeCode(req.params.code);
    const room = store.rooms[code];
    if (!room) {
      res.status(404).json({ error: `Room "${code}" not found.` });
      return;
    }
    const participantId = typeof req.body?.participantId === 'string' ? req.body.participantId : '';
    const option = req.body?.option as OptionKey;
    if (!participantId || !['A', 'B', 'C', 'D'].includes(option)) {
      res.status(400).json({ error: 'Valid participantId and option (A-D) are required.' });
      return;
    }
    const result = submitAnswer(room, participantId, option);
    if (!result.ok) {
      res.status(409).json({ error: result.error });
      return;
    }
    res.json({ record: result.record, room: buildRoomSnapshot(room) });
  });

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url || '/ws', 'http://localhost');
    const initialCode = normalizeCode(url.searchParams.get('code') || store.featuredCode);
    const participantId = url.searchParams.get('participantId') || undefined;

    const meta: ClientMeta = {
      ws,
      roomCode: store.rooms[initialCode] ? initialCode : store.featuredCode,
      participantId,
    };
    wsClients.add(meta);

    const room = store.rooms[meta.roomCode];
    if (room) {
      if (meta.participantId && room.participants[meta.participantId]) {
        room.participants[meta.participantId].connected = true;
        broadcastRoom(meta.roomCode);
      }
      ws.send(JSON.stringify({ type: 'room:state', room: buildRoomSnapshot(room) }));
    }

    ws.on('message', (rawData) => {
      try {
        const msg = JSON.parse(rawData.toString());
        if (msg.type === 'subscribe' && typeof msg.code === 'string') {
          const nextCode = normalizeCode(msg.code);
          if (store.rooms[nextCode]) {
            meta.roomCode = nextCode;
            if (typeof msg.participantId === 'string') {
              meta.participantId = msg.participantId;
            }
            const targetRoom = store.rooms[nextCode];
            if (meta.participantId && targetRoom.participants[meta.participantId]) {
              targetRoom.participants[meta.participantId].connected = true;
            }
            ws.send(JSON.stringify({ type: 'room:state', room: buildRoomSnapshot(targetRoom) }));
          }
        } else if (msg.type === 'answer:lock' && typeof msg.option === 'string' && meta.participantId) {
          const targetRoom = store.rooms[meta.roomCode];
          if (targetRoom && ['A', 'B', 'C', 'D'].includes(msg.option)) {
            submitAnswer(targetRoom, meta.participantId, msg.option as OptionKey);
          }
        } else if (msg.type === 'host:control' && typeof msg.action === 'string') {
          const targetRoom = store.rooms[meta.roomCode];
          if (targetRoom) {
            applyHostControl(targetRoom, msg.action as HostControlAction, msg.questionIndex);
          }
        }
      } catch {
        // Ignore malformed WS payloads
      }
    });

    ws.on('close', () => {
      wsClients.delete(meta);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`QuizArena server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
