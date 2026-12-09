import { useState, type FormEvent } from 'react';
import { TopNav, type AppRoute } from '../components/TopNav';
import type { RoomSnapshot } from '../types';

interface LandingPageProps {
  room: RoomSnapshot | null;
  onNavigate: (route: AppRoute, query?: string) => void;
}

export function LandingPage({ room, onNavigate }: LandingPageProps) {
  const [codeInput, setCodeInput] = useState('');

  const featuredCode = room?.code || 'QA-4829';
  const participantCount = room?.stats.connectedCount ?? 8;
  const maxCapacity = room?.maxCapacity ?? 500;
  const capacityPct = Math.min(100, Math.round((participantCount / Math.max(1, maxCapacity)) * 100));
  const totalQuestions = room?.totalQuestions ?? 15;
  const timerSeconds = room?.questionTimerSeconds ?? 20;
  const basePoints = room?.basePoints ?? 1000;

  const statusLabel =
    room?.phase === 'QUESTION'
      ? `Live · Q${(room.currentQuestionIndex ?? 0) + 1}`
      : room?.phase === 'LEADERBOARD'
        ? 'Leaderboard'
        : room?.phase === 'COMPLETED'
          ? 'Completed'
          : 'Lobby Open';

  const handleQuickJoin = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = codeInput.trim().toUpperCase() || featuredCode;
    onNavigate('/join', `?code=${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      <TopNav
        currentRoute="/"
        onNavigate={onNavigate}
        rightSlot={
          <>
            <button
              type="button"
              onClick={() => onNavigate('/join')}
              className="hidden sm:inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm min-h-[40px] rounded-DEFAULT bg-surface-container-high text-on-surface border border-outline-variant font-label text-label-lg hover:bg-surface-bright transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Enter Code</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/admin')}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm min-h-[40px] rounded-DEFAULT bg-primary-container text-on-primary-container font-label text-label-lg hover:opacity-90 transition-opacity duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Host Quiz</span>
            </button>
          </>
        }
      />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-gutter-md md:px-page-margin py-gutter-xl md:py-section grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
          <div className="lg:col-span-7 flex flex-col gap-gutter-lg">
            <div className="inline-flex items-center gap-gutter-sm self-start px-gutter-md py-gutter-xs rounded-full bg-surface-container border border-outline-variant">
              <span aria-hidden="true" className="inline-block w-2.5 h-2.5 rounded-full bg-success" />
              <span className="font-label text-label-md text-on-surface-variant">
                Live Arena · 100–500 simultaneous participants
              </span>
            </div>

            <h1 className="font-display text-display-lg-mobile md:text-display-lg text-on-surface text-balance">
              Step into the arena and compete live.
            </h1>

            <p className="text-body-lg text-on-surface-variant max-w-prose text-pretty">
              Enter your competition code to join up to 500 players in real time, answer against the clock, and climb the live leaderboard from any browser.
            </p>

            {/* Primary Quick-Join Card */}
            <div className="bg-surface-container border-2 border-primary rounded-lg p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md">
              <form onSubmit={handleQuickJoin} className="flex flex-col sm:flex-row items-stretch sm:items-end gap-gutter-sm">
                <label className="flex-1 flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Enter competition code
                  </span>
                  <div className="relative flex items-center">
                    <span
                      className="material-symbols-outlined absolute left-3.5 text-primary pointer-events-none"
                      aria-hidden="true"
                    >
                      tag
                    </span>
                    <input
                      type="text"
                      name="code"
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                      placeholder={featuredCode}
                      aria-label="Competition code"
                      className="w-full min-h-[52px] pl-11 pr-gutter-md py-gutter-sm rounded-DEFAULT bg-surface-container-lowest border border-outline-variant text-on-surface placeholder:text-outline font-mono text-mono-md uppercase tracking-wider focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                    />
                  </div>
                </label>

                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-sm min-h-[52px] rounded-DEFAULT bg-primary-container text-on-primary-container font-label text-label-lg hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-opacity duration-state-change shrink-0 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    bolt
                  </span>
                  <span>Join Competition</span>
                </button>
              </form>

              <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-xs border-t border-outline-variant">
                <span className="text-label-md text-on-surface-variant">
                  No account required for participants
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('/admin')}
                  className="inline-flex items-center gap-gutter-xs font-label text-label-md text-secondary hover:underline cursor-pointer"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    add_circle
                  </span>
                  <span>Hosting an event? Create Competition</span>
                </button>
              </div>
            </div>
          </div>

          {/* Live Arena Preview Card */}
          <div className="lg:col-span-5">
            <article className="bg-surface-container border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-lg">
              <header className="flex items-start justify-between gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-secondary">
                    Featured Live Session
                  </span>
                  <h2 className="font-title text-title-lg text-on-surface">
                    {room?.title || 'Global Cloud Architecture Cup'}
                  </h2>
                </div>
                <span
                  role="status"
                  className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-secondary-container text-on-secondary-container shrink-0"
                >
                  <span className="text-label-md whitespace-nowrap">{statusLabel}</span>
                </span>
              </header>

              <div className="grid grid-cols-2 gap-gutter-md">
                <div className="bg-surface-container-low border border-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface-variant">Room Code</span>
                  <span className="font-mono text-mono-lg text-primary tabular-nums">
                    {featuredCode}
                  </span>
                </div>
                <div className="bg-surface-container-low border border-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface-variant">
                    Participants
                  </span>
                  <span className="font-mono text-mono-lg text-on-surface tabular-nums">
                    {participantCount}
                    <span className="text-body-md text-on-surface-variant"> / {maxCapacity}</span>
                  </span>
                </div>
              </div>

              {/* Capacity Fill Meter */}
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between text-label-md text-on-surface-variant">
                  <span>Arena Capacity</span>
                  <span className="font-mono text-secondary tabular-nums">{capacityPct}% filled</span>
                </div>
                <div
                  className="w-full h-2 rounded-full bg-surface-container-high overflow-hidden"
                  role="progressbar"
                  aria-valuenow={capacityPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Arena capacity"
                >
                  <div
                    className="h-full rounded-full bg-secondary-container transition-all duration-surface-enter"
                    style={{ width: `${Math.max(4, capacityPct)}%` }}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between text-body-md">
                  <span className="text-on-surface-variant">Format</span>
                  <span className="text-on-surface font-title text-title-md tabular-nums">
                    {totalQuestions} Questions · {timerSeconds}s Timer
                  </span>
                </div>
                <div className="flex items-center justify-between text-body-md">
                  <span className="text-on-surface-variant">Scoring Rule</span>
                  <span className="text-on-surface font-title text-title-md tabular-nums">
                    {basePoints.toLocaleString()} pts + Speed Bonus
                  </span>
                </div>
              </div>

              <footer className="pt-gutter-md border-t border-outline-variant flex items-center justify-between gap-gutter-md">
                <span className="text-label-md text-on-surface-variant tabular-nums">
                  Hosted by {room?.hostName || 'Alex Rivera'}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('/join', `?code=${encodeURIComponent(featuredCode)}`)}
                  className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-primary hover:underline cursor-pointer"
                >
                  <span>Enter Waiting Room</span>
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>
              </footer>
            </article>
          </div>
        </section>

        {/* Platform Capabilities Grid */}
        <section className="max-w-7xl mx-auto px-gutter-md md:px-page-margin pb-section">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
            <article className="h-full bg-surface-container border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-sm">
              <header className="flex items-center justify-between gap-gutter-sm">
                <h3 className="font-title text-title-lg text-on-surface">Sub-Second Sync</h3>
                <span className="material-symbols-outlined text-secondary" aria-hidden="true">
                  speed
                </span>
              </header>
              <p className="text-body-md text-on-surface-variant">
                Questions, countdowns, and answer locks stay synchronized across up to 500 concurrent players on any network.
              </p>
            </article>

            <article className="h-full bg-surface-container border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-sm">
              <header className="flex items-center justify-between gap-gutter-sm">
                <h3 className="font-title text-title-lg text-on-surface">Live Leaderboard</h3>
                <span className="material-symbols-outlined text-primary" aria-hidden="true">
                  leaderboard
                </span>
              </header>
              <p className="text-body-md text-on-surface-variant">
                Instant rank updates after every question with speed multipliers, streak indicators, and accuracy breakdowns.
              </p>
            </article>

            <article className="h-full bg-surface-container border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-sm">
              <header className="flex items-center justify-between gap-gutter-sm">
                <h3 className="font-title text-title-lg text-on-surface">Host Control Room</h3>
                <span className="material-symbols-outlined text-secondary" aria-hidden="true">
                  tune
                </span>
              </header>
              <p className="text-body-md text-on-surface-variant">
                Author questions, adjust per-round timers, configure scoring rules, and pace the live competition from one dashboard.
              </p>
            </article>
          </div>
        </section>
      </main>

      <footer className="border-t border-outline-variant bg-surface-container-lowest">
        <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin py-gutter-lg flex flex-col sm:flex-row items-center justify-between gap-gutter-md">
          <span className="text-label-md text-on-surface-variant">
            QuizArena · Real-time Competition Platform
          </span>
          <div className="flex items-center gap-gutter-lg">
            <button
              type="button"
              onClick={() => onNavigate('/join')}
              className="text-label-md text-on-surface-variant hover:text-on-surface cursor-pointer"
            >
              Join Room
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/admin')}
              className="text-label-md text-on-surface-variant hover:text-on-surface cursor-pointer"
            >
              Admin Console
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
