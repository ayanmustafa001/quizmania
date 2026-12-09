import { TopNav, type AppRoute } from '../components/TopNav';
import type { ClientSession } from '../lib/api';
import type { RoomSnapshot } from '../types';

interface ResultsPageProps {
  room: RoomSnapshot | null;
  session: ClientSession;
  onNavigate: (route: AppRoute, query?: string) => void;
}

export function ResultsPage({ room, session, onNavigate }: ResultsPageProps) {
  const participants = room?.participants ?? [];
  const totalPlayers = participants.length || 1;
  const me = participants.find((p) => p.id === session.participantId) ?? participants[0] ?? null;

  const finalRank = me?.rank ?? 1;
  const topPercentile = Math.max(1, Math.round((finalRank / totalPlayers) * 100));
  const missedCount = me ? Math.max(0, me.answeredCount - me.correctCount) : 0;

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      <TopNav
        currentRoute="/results"
        onNavigate={onNavigate}
        rightSlot={
          <button
            type="button"
            onClick={() => onNavigate('/join')}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm min-h-[40px] rounded-DEFAULT bg-primary-container text-on-primary-container font-label text-label-lg hover:opacity-90 transition-opacity duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Join Next Quiz</span>
          </button>
        }
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-gutter-md md:px-page-margin py-gutter-xl flex flex-col gap-gutter-xl">
        {/* Personal Results Banner */}
        <section className="bg-surface-container border border-outline-variant rounded-lg p-gutter-lg md:p-gutter-xl flex flex-col md:flex-row md:items-center justify-between gap-gutter-lg">
          <div className="flex flex-col gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <span
                role="status"
                className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-success-container text-on-success-container"
              >
                <span className="text-label-md">
                  {room?.phase === 'COMPLETED' ? 'Competition Complete' : 'Live Standings Snapshot'}
                </span>
              </span>
              <span className="font-mono text-label-md text-on-surface-variant">
                {room?.code || session.roomCode}
              </span>
            </div>
            <h1 className="font-headline text-headline-lg text-on-surface">
              Final Results: {me?.name || session.displayName}
            </h1>
            <p className="text-body-md text-on-surface-variant max-w-prose">
              You finished in the top {topPercentile}% of {totalPlayers} participants in{' '}
              {room?.title || 'Global Cloud Architecture Cup'}.
            </p>
          </div>

          <div className="flex items-center gap-gutter-md shrink-0">
            <div className="bg-surface-container-low border border-primary rounded-lg px-gutter-lg py-gutter-md flex flex-col items-center">
              <span className="font-label text-label-md text-on-surface-variant">Final Rank</span>
              <span className="font-mono text-mono-lg text-primary tabular-nums">
                #{finalRank} / {totalPlayers}
              </span>
            </div>
          </div>
        </section>

        {/* Accuracy & Performance Metrics */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
          <article className="h-full bg-surface-container border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface-variant">Final Score</span>
            <span className="font-mono text-mono-lg text-on-surface tabular-nums">
              {(me?.score ?? 0).toLocaleString()}
            </span>
            <span className="text-label-md text-secondary tabular-nums">
              Including +{(me?.speedBonusTotal ?? 0).toLocaleString()} speed bonus
            </span>
          </article>

          <article className="h-full bg-surface-container border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface-variant">Accuracy</span>
            <span className="font-mono text-mono-lg text-success tabular-nums">
              {me?.accuracyPercent ?? 0}%
            </span>
            <span className="text-label-md text-on-surface-variant tabular-nums">
              {me?.correctCount ?? 0} correct · {missedCount} missed
            </span>
          </article>

          <article className="h-full bg-surface-container border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface-variant">
              Avg Response Time
            </span>
            <span className="font-mono text-mono-lg text-on-surface tabular-nums">
              {me && me.avgResponseSeconds > 0 ? `${me.avgResponseSeconds}s` : '—'}
            </span>
            <span className="text-label-md text-on-surface-variant tabular-nums">
              Arena average:{' '}
              {room?.stats.arenaAverageResponseSeconds
                ? `${room.stats.arenaAverageResponseSeconds}s`
                : '—'}
            </span>
          </article>

          <article className="h-full bg-surface-container border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface-variant">Best Streak</span>
            <span className="font-mono text-mono-lg text-primary tabular-nums">
              {me?.bestStreak ?? 0}x
            </span>
            <span className="text-label-md text-on-surface-variant tabular-nums">
              {me?.answeredCount ?? 0} of {room?.totalQuestions ?? 15} questions answered
            </span>
          </article>
        </section>

        {/* Final Standings Table */}
        <section className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-md">
            <h2 className="font-title text-title-lg text-on-surface">Official Final Standings</h2>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="text-label-lg text-primary hover:underline cursor-pointer"
            >
              Return Home
            </button>
          </div>

          <div className="w-full overflow-x-auto bg-surface-container border border-outline-variant rounded-lg">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-high border-b border-outline-variant">
                <tr>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-on-surface-variant">
                    <span className="font-label text-label-md">Final Rank</span>
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-on-surface-variant">
                    <span className="font-label text-label-md">Participant</span>
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm text-on-surface-variant">
                    <span className="font-label text-label-md">Accuracy</span>
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-md py-gutter-sm text-on-surface-variant text-right"
                  >
                    <span className="font-label text-label-md">Total Score</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {participants.map((p) => {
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
                      <td
                        className={`px-gutter-md py-gutter-md ${
                          isMe ? 'text-primary' : 'text-on-surface'
                        }`}
                      >
                        <span className="font-title text-title-md">
                          {isMe ? `${p.name} (You)` : p.name}
                        </span>
                      </td>
                      <td
                        className={`px-gutter-md py-gutter-md tabular-nums ${
                          p.accuracyPercent >= 85 ? 'text-success' : 'text-on-surface'
                        }`}
                      >
                        <span className="text-body-md">
                          {p.accuracyPercent}% ({p.correctCount}/{p.answeredCount})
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
                })}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
