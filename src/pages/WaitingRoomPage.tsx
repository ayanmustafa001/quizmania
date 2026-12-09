import { useEffect, useState } from 'react';
import type { AppRoute } from '../components/TopNav';
import { sendHostControl, type ClientSession } from '../lib/api';
import type { RoomSnapshot } from '../types';

interface WaitingRoomPageProps {
  room: RoomSnapshot | null;
  session: ClientSession;
  onNavigate: (route: AppRoute, query?: string) => void;
}

export function WaitingRoomPage({ room, session, onNavigate }: WaitingRoomPageProps) {
  const [starting, setStarting] = useState(false);

  // Automatically enter live quiz when host launches the competition
  useEffect(() => {
    if (!room) return;
    if (room.phase === 'QUESTION') {
      onNavigate('/quiz');
    } else if (room.phase === 'COMPLETED') {
      onNavigate('/results');
    }
  }, [room?.phase, onNavigate, room]);

  const code = room?.code || session.roomCode || 'QA-4829';
  const participants = room?.participants ?? [];
  const connectedCount = room?.stats.connectedCount ?? participants.length;
  const maxCapacity = room?.maxCapacity ?? 500;
  const totalQuestions = room?.totalQuestions ?? 15;
  const timerSeconds = room?.questionTimerSeconds ?? 20;
  const maxSpeedBonus = room?.maxSpeedBonus ?? 500;

  // Put current participant first in the player grid, followed by up to 6 others
  const me = participants.find((p) => p.id === session.participantId);
  const others = participants.filter((p) => p.id !== session.participantId);
  const visiblePlayers = [...(me ? [me] : []), ...others].slice(0, 7);
  const remainingCount = Math.max(0, connectedCount - visiblePlayers.length);

  const handleEnterLive = async () => {
    if (!room) return;
    if (room.phase === 'QUESTION') {
      onNavigate('/quiz');
      return;
    }
    setStarting(true);
    try {
      await sendHostControl(room.code, 'launch');
      onNavigate('/quiz');
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      {/* Shared Waiting Room Header */}
      <header className="sticky top-0 z-30 bg-surface-container-lowest border-b border-outline-variant">
        <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin h-16 flex items-center justify-between gap-gutter-md">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="flex items-center gap-gutter-sm text-on-surface shrink-0 cursor-pointer"
          >
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-DEFAULT bg-primary-container text-on-primary-container">
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                bolt
              </span>
            </span>
            <span className="font-headline text-headline-sm tracking-tight">QuizArena</span>
          </button>

          <div className="flex items-center gap-gutter-md">
            <div className="hidden sm:flex items-center gap-gutter-sm px-gutter-md py-gutter-xs rounded-full bg-surface-container border border-outline-variant">
              <span
                role="status"
                aria-label="Connected"
                className="inline-block w-2.5 h-2.5 rounded-full bg-success"
              />
              <span className="font-mono text-mono-md text-on-surface tabular-nums">{code}</span>
            </div>
            <span className="font-label text-label-lg text-on-surface-variant">
              {me?.name || session.displayName}
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-gutter-md md:px-page-margin py-gutter-xl flex flex-col gap-gutter-xl">
        {/* Lobby Header Card */}
        <section className="bg-surface-container border border-outline-variant rounded-lg p-gutter-lg md:p-gutter-xl flex flex-col md:flex-row md:items-center justify-between gap-gutter-lg">
          <div className="flex flex-col gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm flex-wrap">
              <span
                role="status"
                className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-secondary-container text-on-secondary-container"
              >
                <span className="text-label-md">
                  {room?.phase === 'LEADERBOARD' ? 'Round Complete · Next Question Soon' : 'Waiting for Host'}
                </span>
              </span>
              <span className="text-label-md text-on-surface-variant">
                Hosted by {room?.hostName || 'Alex Rivera'}
              </span>
            </div>
            <h1 className="font-headline text-headline-lg text-on-surface">
              {room?.title || 'Global Cloud Architecture Cup'}
            </h1>
            <p className="text-body-md text-on-surface-variant max-w-prose">
              Stay on this screen. Question 1 will appear automatically as soon as the host starts the competition.
            </p>
          </div>

          {/* Participant Count Highlight */}
          <div className="bg-surface-container-low border border-outline-variant rounded-lg p-gutter-lg flex flex-col items-start md:items-end gap-gutter-xs shrink-0">
            <span className="font-label text-label-md text-on-surface-variant">
              Participants Connected
            </span>
            <div className="flex items-baseline gap-gutter-xs">
              <span className="font-mono text-mono-lg text-primary tabular-nums">
                {connectedCount}
              </span>
              <span className="font-mono text-mono-md text-on-surface-variant tabular-nums">
                / {maxCapacity}
              </span>
            </div>
            <span className="text-label-md text-success">Live WebSocket room active</span>
          </div>
        </section>

        {/* Competition Rules & Details */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
          <article className="bg-surface-container border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface-variant">Total Questions</span>
            <span className="font-headline text-headline-md text-on-surface tabular-nums">
              {totalQuestions} Rounds
            </span>
            <span className="text-body-md text-on-surface-variant">4-option multiple choice</span>
          </article>

          <article className="bg-surface-container border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface-variant">
              Time Per Question
            </span>
            <span className="font-headline text-headline-md text-on-surface tabular-nums">
              {timerSeconds} Seconds
            </span>
            <span className="text-body-md text-on-surface-variant">
              Faster answers earn up to +{maxSpeedBonus} bonus
            </span>
          </article>

          <article className="bg-surface-container border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface-variant">Your Room Code</span>
            <span className="font-mono text-mono-lg text-secondary tabular-nums">{code}</span>
            <span className="text-body-md text-on-surface-variant">
              Joined as {me?.name || session.displayName}
            </span>
          </article>
        </section>

        {/* Recent Participants Joined */}
        <section className="bg-surface-container border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-md">
            <h2 className="font-title text-title-lg text-on-surface">Recently Joined Players</h2>
            <span
              role="status"
              className="inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded-full bg-primary-container text-on-primary-container font-mono tabular-nums"
            >
              <span className="text-label-md">{connectedCount} online</span>
            </span>
          </header>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-gutter-sm">
            {visiblePlayers.map((player) => {
              const isMe = player.id === session.participantId;
              return (
                <div
                  key={player.id}
                  className={`px-gutter-md py-gutter-sm rounded-DEFAULT bg-surface-container-low flex items-center justify-between gap-gutter-xs ${
                    isMe ? 'border border-primary' : 'border border-outline-variant'
                  }`}
                >
                  <span
                    className={`truncate ${
                      isMe ? 'font-label text-label-lg text-on-surface' : 'font-body text-body-md text-on-surface'
                    }`}
                  >
                    {isMe ? `${player.name} (You)` : player.name}
                  </span>
                  <span className="w-2 h-2 rounded-full bg-success shrink-0" />
                </div>
              );
            })}

            {remainingCount > 0 && (
              <div className="px-gutter-md py-gutter-sm rounded-DEFAULT bg-surface-container-low border border-outline-variant text-on-surface-variant flex items-center justify-center">
                <span className="font-label text-label-md tabular-nums">
                  +{remainingCount} more players
                </span>
              </div>
            )}
          </div>

          <div className="pt-gutter-sm flex items-center justify-between border-t border-outline-variant gap-gutter-md">
            <button
              type="button"
              onClick={() => onNavigate('/join', `?code=${encodeURIComponent(code)}`)}
              className="text-label-lg text-on-surface-variant hover:text-on-surface cursor-pointer"
            >
              Leave Lobby
            </button>
            <button
              type="button"
              onClick={handleEnterLive}
              disabled={starting}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm min-h-[44px] rounded-DEFAULT bg-primary-container text-on-primary-container font-label text-label-lg hover:opacity-90 disabled:opacity-60 transition-opacity duration-state-change cursor-pointer"
            >
              <span>{starting ? 'Starting...' : 'Start Live Question'}</span>
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
