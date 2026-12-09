import type {
  HostControlAction,
  OptionKey,
  PublicParticipant,
  QuizQuestion,
  RoomSnapshot,
  RoomSummary,
} from '../types';

export interface ClientSession {
  roomCode: string;
  participantId: string;
  displayName: string;
}

const SESSION_KEY = 'quizarena_session_v1';

export function getSavedSession(): ClientSession {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ClientSession>;
      return {
        roomCode: parsed.roomCode || 'QA-4829',
        participantId: parsed.participantId || '',
        displayName: parsed.displayName || 'Maya Lin',
      };
    }
  } catch {
    // Ignore storage errors
  }
  return {
    roomCode: 'QA-4829',
    participantId: '',
    displayName: 'Maya Lin',
  };
}

export function saveSession(next: Partial<ClientSession>): ClientSession {
  const merged = { ...getSavedSession(), ...next };
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(merged));
  } catch {
    // Ignore storage errors
  }
  return merged;
}

export async function fetchRooms(): Promise<{ featuredCode: string; rooms: RoomSummary[] }> {
  const res = await fetch('/api/rooms');
  if (!res.ok) throw new Error('Failed to fetch rooms');
  return res.json();
}

export async function fetchRoom(code: string): Promise<RoomSnapshot> {
  const clean = code.trim().toUpperCase();
  const res = await fetch(`/api/rooms/${encodeURIComponent(clean)}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Room ${clean} not found`);
  }
  const data = await res.json();
  return data.room;
}

export async function createRoom(title?: string, hostName?: string): Promise<RoomSnapshot> {
  const res = await fetch('/api/rooms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, hostName }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to create room');
  }
  const data = await res.json();
  return data.room;
}

export interface RoomPatchPayload {
  title?: string;
  hostName?: string;
  maxCapacity?: number;
  questionTimerSeconds?: number;
  basePoints?: number;
  maxSpeedBonus?: number;
  streakMultiplierEnabled?: boolean;
  showLeaderboardAfterRound?: boolean;
  questions?: QuizQuestion[];
}

export async function updateRoomConfig(code: string, patch: RoomPatchPayload): Promise<RoomSnapshot> {
  const res = await fetch(`/api/rooms/${encodeURIComponent(code)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to update room');
  }
  const data = await res.json();
  return data.room;
}

export async function joinRoom(
  code: string,
  name: string,
  participantId?: string,
): Promise<{ participant: PublicParticipant; room: RoomSnapshot }> {
  const res = await fetch(`/api/rooms/${encodeURIComponent(code.trim().toUpperCase())}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, participantId }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to join competition');
  }
  return res.json();
}

export async function sendHostControl(
  code: string,
  action: HostControlAction,
  questionIndex?: number,
): Promise<RoomSnapshot> {
  const res = await fetch(`/api/rooms/${encodeURIComponent(code)}/control`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, questionIndex }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to execute control action');
  }
  const data = await res.json();
  return data.room;
}

export async function lockParticipantAnswer(
  code: string,
  participantId: string,
  option: OptionKey,
): Promise<{ room: RoomSnapshot }> {
  const res = await fetch(`/api/rooms/${encodeURIComponent(code)}/answer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ participantId, option }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to lock answer');
  }
  return res.json();
}
