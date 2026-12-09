import { useEffect, useRef } from 'react';
import { TopNav, type AppRoute } from '../components/TopNav';
import { sendHostControl, type ClientSession } from '../lib/api';
import type { RoomPhase, RoomSnapshot } from '../types';

interface LiveLeaderboardPageProps {
  room: RoomSnapshot | null;
  session: ClientSession;
  onNavigate: (route: AppRoute, query?: string) => void;
}

export function LiveLeaderboardPage({ room, session, onNavigate }: LiveLeaderboardPageProps) {
  const prevPhaseRef = useRef<RoomPhase | undefined>(room?.phase);

  // Auto-advance back to Live Quiz when host starts the next question
  useEffect(() => {
    if (!room) return;
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = room.phase;
    if (prev === 'LEADERBOARD' && room.phase === 'QUESTION') {
      onNavigate('/quiz');
    } else if (prev === 'LEADERBOARD' && room.phase === 'COMPLETED') {
      onNavigate('/results');
    }
  }, [room?.phase, onNavigate, room]);

  const participants = room?.participants ?? [];
  const top3 = participants.slice(0, 3);
  const me = participants.find((p) => p.id === session.participantId);
  const questionNum = (room?.currentQuestionIndex ?? 0) + 1;
  const totalQuestions = room?.totalQuestions ?? 15;
  const hasMoreQuestions = questionNum < totalQuestions;

  const handleNextOrResults = async () => {
    if (!room) {
      onNavigate('/results');
      return;
    }
    if (room.phase === 'COMPLETED' || !hasMoreQuestions) {
      onNavigate('/results');
      return;
    }
    await sendHostControl(room.code, 'next');
    onNavigate('/quiz');
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      <TopNav
        currentRoute="/leaderboard"
        onNavigate={onNavigate}
        rightSlot={
          <span
            role="status"
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-secondary-container text-on-secondary-container"
          >
            <span className="text-label-md tabular-nums whitespace-nowrap">
              After Q{questionNum} / {totalQuestions}
            </span>
          </span>
        }
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-gutter-md md:px-page-margin py-gutter-xl flex flex-col gap-gutter-xl">
        {/* Header Summary */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-secondary">
              {room?.title || 'Global Cloud Architecture Cup'} · Room{' '}
              {room?.code || session.roomCode}
            </span>
            <h1 className="font-headline text-headline-lg text-on-surface">Live Leaderboard</h1>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-md">
            <div className="px-gutter-md py-gutter-sm rounded-DEFAULT bg-surface-container border border-outline-variant flex items-center gap-gutter-sm">
              <span className="font-label text-label-md text-on-surface-variant">Your Rank:</span>
              <span className="font-mono text-mono-md text-primary tabular-nums">
                {me ? `#${me.rank}` : '—'}
              </span>
              {me && me.rankDelta !== 0 && (
                <span
                  className={`text-label-md tabular-nums ${
                    me.rankDelta > 0 ? 'text-success' : 'text-error'
                  }`}
                >
                  {me.rankDelta > 0 ? `+${me.rankDelta}` : me.rankDelta}
                </span>
              )}
            </div>

            {room?.phase === 'LEADERBOARD' && hasMoreQuestions && (
              <button
                type="button"
                onClick={handleNextOrResults}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm min-h-[40px] rounded-DEFAULT bg-secondary-container text-on-secondary-container font-label text-label-lg hover:opacity-90 transition-opacity duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Next Question</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigate('/results')}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm min-h-[40px] rounded-DEFAULT bg-primary-container text-on-primary-container font-label text-label-lg hover:opacity-90 transition-opacity duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>View Final Results</span>
            </button>
          </div>
        </section>

        {/* Top 3 Podium Cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch">
          {[0, 1, 2].map((idx) => {
            const p = top3[idx];
            if (!p) {
              return (
                <article
                  key={idx}
                  className="h-full bg-surface-container border border-outline-variant rounded-lg p-gutter-lg flex flex-col justify-between gap-gutter-md"
                >
                  <header className="flex items-center justify-between gap-gutter-sm">
                    <span className="inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded-full bg-surface-container-highest text-on-surface-variant font-mono text-label-md tabular-nums">
                      #{idx + 1}
                    </span>
                  </header>
                  <div className="flex flex-col gap-gutter-xs">
                    <h2 className="font-headline text-headline-md text-on-surface-variant">
                      Open Podium Slot
                    </h2>
                    <span className="font-mono text-mono-lg text-on-surface-variant tabular-nums">
                      0 pts
                    </span>
                  </div>
                </article>
              );
            }

            const isFirst = idx === 0;
            const isSecond = idx === 1;
            const iconName = isFirst
              ? 'emoji_events'
              : isSecond
                ? 'military_tech'
                : 'workspace_premium';
            const iconColor = isFirst
              ? 'text-primary'
              : isSecond
                ? 'text-secondary'
                : 'text-tertiary';

            return (
              <article
                key={p.id}
                className={`h-full bg-surface-container rounded-lg p-gutter-lg flex flex-col justify-between gap-gutter-md ${
                  isFirst ? 'border-2 border-primary' : 'border border-outline-variant'
                }`}
              >
                <header className="flex items-center justify-between gap-gutter-sm">
                  <span
                    className={`inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded-full font-mono text-label-md tabular-nums ${
                      isFirst
                        ? 'bg-primary-container text-on-primary-container'
                        : isSecond
                          ? 'bg-surface-container-highest text-secondary'
                          : 'bg-surface-container-highest text-on-surface-variant'
                    }`}
                  >
                    {isFirst ? '#1 Leader' : `#${idx + 1}`}
                  </span>
                  <span className={`material-symbols-outlined ${iconColor}`} aria-hidden="true">
                    {iconName}
                  </span>
                </header>
                <div className="flex flex-col gap-gutter-xs">
                  <h2 className="font-headline text-headline-md text-on-surface">
                    {p.id === session.participantId ? `${p.name} (You)` : p.name}
                  </h2>
                  <span
                    className={`font-mono text-mono-lg tabular-nums ${
                      isFirst ? 'text-primary' : 'text-on-surface'
                    }`}
                  >
                    {p.score.toLocaleString()} pts
                  </span>
                </div>
                <div className="flex items-center justify-between text-label-md text-on-surface-variant pt-gutter-sm border-t border-outline-variant">
                  <span className="tabular-nums">
                    {p.correctCount} / {p.answeredCount} correct
                  </span>
                  <span
                    className={`tabular-nums ${
                      isFirst ? 'text-success' : isSecond ? 'text-secondary' : 'text-on-surface-variant'
                    }`}
                  >
                    {p.currentStreak}x streak
                  </span>
                </div>
              </article>
            );
          })}
        </section>

        {/* Full Standings Table */}
        <section className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-md">
            <h2 className="font-title text-title-lg text-on-surface">
              Top Standings ({room?.stats.connectedCount ?? participants.length} Active Players)
            </h2>
            <span className="text-label-md text-on-surface-variant">Live WebSocket standings</span>
          </div>

          <div className="w-full overflow-x-auto bg-surface-container border border-outline-variant rounded-lg">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-high border-b border-outline-variant">
                <tr>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-on-surface-variant">
                    <span className="font-label text-label-md">Rank</span>
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-on-surface-variant">
                    <span className="font-label text-label-md">Participant</span>
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-gutter-sm text-on-surface-variant hidden sm:table-cell"
                  >
                    <span className="font-label text-label-md">Accuracy</span>
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-gutter-sm text-on-surface-variant hidden md:table-cell"
                  >
                    <span className="font-label text-label-md">Avg Response</span>
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-gutter-sm text-on-surface-variant text-right"
                  >
                    <span className="font-label text-label-md">Score</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {participants.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-gutter-md py-gutter-xl text-center text-body-md text-on-surface-variant"
                    >
                      No participants have joined this room yet.
                    </td>
                  </tr>
                ) : (
                  participants.map((p) => {
                    const isMe = p.id === session.participantId;
                    return (
                      <tr
                        key={p.id}
                        className={
                          isMe
                            ? 'bg-surface-container-highest'
                            : 'hover:bg-surface-container-high transition-colors duration-state-change'
                        }
                      >
                        <td
                          className={`px-gutter-md py-gutter-md font-mono tabular-nums ${
                            isMe || p.rank === 1
                              ? 'text-primary'
                              : p.rank === 2
                                ? 'text-secondary'
                                : 'text-on-surface-variant'
                          }`}
                        >
                          <span>#{p.rank}</span>
                        </td>
                        <td className="px-gutter-md py-gutter-md text-on-surface">
                          <span
                            className={`font-title text-title-md ${
                              isMe ? 'text-primary' : 'text-on-surface'
                            }`}
                          >
                            {isMe ? `${p.name} (You)` : p.name}
                          </span>
                        </td>
                        <td
                          className={`px-gutter-md py-gutter-md tabular-nums hidden sm:table-cell ${
                            isMe ? 'text-on-surface' : 'text-on-surface-variant'
                          }`}
                        >
                          <span className="text-body-md">{p.accuracyPercent}%</span>
                        </td>
                        <td
                          className={`px-gutter-md py-gutter-md font-mono tabular-nums hidden md:table-cell ${
                            isMe ? 'text-on-surface' : 'text-on-surface-variant'
                          }`}
                        >
                          <span className="text-body-md">
                            {p.avgResponseSeconds > 0 ? `${p.avgResponseSeconds}s` : '—'}
                          </span>
                        </td>
                        <td
                          className={`px-gutter-md py-gutter-md text-right font-mono tabular-nums ${
                            isMe ? 'text-primary' : 'text-on-surface'
                          }`}
                        >
                          <span>{p.score.toLocaleString()}</span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
