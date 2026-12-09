import { useEffect, useState } from 'react';
import type { AppRoute } from '../components/TopNav';
import { joinRoom, lockParticipantAnswer, sendHostControl, type ClientSession } from '../lib/api';
import type { OptionKey, RoomSnapshot } from '../types';

interface LiveQuizPageProps {
  room: RoomSnapshot | null;
  session: ClientSession;
  onSessionChange: (next: Partial<ClientSession>) => void;
  onNavigate: (route: AppRoute, query?: string) => void;
}

const OPTIONS: OptionKey[] = ['A', 'B', 'C', 'D'];

export function LiveQuizPage({
  room,
  session,
  onSessionChange,
  onNavigate,
}: LiveQuizPageProps) {
  const [selectedOption, setSelectedOption] = useState<OptionKey | null>(null);
  const [locking, setLocking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [displaySeconds, setDisplaySeconds] = useState<number>(room?.remainingSeconds ?? 20);

  const currentQuestion = room?.currentQuestion ?? null;
  const questionId = currentQuestion?.id ?? '';

  // Ensure participant is registered if they navigated straight to /quiz
  useEffect(() => {
    if (!room) return;
    if (!session.participantId || !room.participants.some((p) => p.id === session.participantId)) {
      const name = session.displayName || 'Maya Lin';
      void joinRoom(room.code, name)
        .then(({ participant }) => {
          onSessionChange({ roomCode: room.code, participantId: participant.id, displayName: participant.name });
        })
        .catch(() => {
          // Ignore silent join error
        });
    }
  }, [room, session.participantId, session.displayName, onSessionChange]);

  // Reset local selection when question changes
  useEffect(() => {
    setSelectedOption(null);
    setErrorMsg(null);
  }, [questionId]);

  // Smooth local countdown aligned with authoritative server questionEndsAt
  useEffect(() => {
    if (!room) return;
    const syncTimer = () => {
      if (room.phase === 'QUESTION' && !room.paused && room.questionEndsAt) {
        const secs = Math.max(0, Math.ceil((room.questionEndsAt - Date.now()) / 1000));
        setDisplaySeconds(secs);
      } else {
        setDisplaySeconds(room.remainingSeconds);
      }
    };
    syncTimer();
    const interval = window.setInterval(syncTimer, 250);
    return () => window.clearInterval(interval);
  }, [room]);

  // Auto-navigate when host transitions room to LEADERBOARD or COMPLETED
  useEffect(() => {
    if (!room) return;
    if (room.phase === 'COMPLETED') {
      const timer = window.setTimeout(() => onNavigate('/results'), 1400);
      return () => window.clearTimeout(timer);
    }
    if (room.phase === 'LEADERBOARD') {
      const timer = window.setTimeout(() => onNavigate('/leaderboard'), 1600);
      return () => window.clearTimeout(timer);
    }
  }, [room?.phase, onNavigate, room]);

  const me = room?.participants.find((p) => p.id === session.participantId);
  const lockedOption = me?.currentAnswerOption ?? null;
  const activeSelection = lockedOption ?? selectedOption;

  const questionNum = (room?.currentQuestionIndex ?? 0) + 1;
  const totalQuestions = room?.totalQuestions ?? 15;
  const progressPct = Math.round((questionNum / Math.max(1, totalQuestions)) * 100);
  const isWarning = displaySeconds <= 10;

  const formattedSeconds = `00:${displaySeconds < 10 ? `0${displaySeconds}` : displaySeconds}`;

  const handleLock = async () => {
    if (!room || !activeSelection || lockedOption) return;
    setLocking(true);
    setErrorMsg(null);
    try {
      let pid = session.participantId;
      if (!pid || !room.participants.some((p) => p.id === pid)) {
        const joined = await joinRoom(room.code, session.displayName || 'Maya Lin');
        pid = joined.participant.id;
        onSessionChange({
          roomCode: room.code,
          participantId: pid,
          displayName: joined.participant.name,
        });
      }
      if (room.phase !== 'QUESTION') {
        await sendHostControl(room.code, 'launch');
      }
      await lockParticipantAnswer(room.code, pid, activeSelection);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to lock answer');
    } finally {
      setLocking(false);
    }
  };

  // Keyboard shortcuts 1-4 or A-D
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (lockedOption || room?.phase !== 'QUESTION') return;
      const key = e.key.toUpperCase();
      if (key === '1' || key === 'A') setSelectedOption('A');
      else if (key === '2' || key === 'B') setSelectedOption('B');
      else if (key === '3' || key === 'C') setSelectedOption('C');
      else if (key === '4' || key === 'D') setSelectedOption('D');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lockedOption, room?.phase]);

  const myResult = me?.lastAnswerResult;

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      {/* Focused Live Quiz Header */}
      <header className="sticky top-0 z-30 bg-surface-container-lowest border-b border-outline-variant">
        <div className="max-w-5xl mx-auto px-gutter-md md:px-page-margin h-16 flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center justify-center w-9 h-9 rounded-DEFAULT bg-primary-container text-on-primary-container cursor-pointer shrink-0"
              aria-label="Back to QuizArena home"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                bolt
              </span>
            </button>
            <div className="flex flex-col">
              <span className="font-title text-title-md text-on-surface truncate max-w-[200px] sm:max-w-none">
                {room?.title || 'Global Cloud Architecture Cup'}
              </span>
              <span className="font-mono text-label-md text-on-surface-variant tabular-nums">
                Room {room?.code || session.roomCode} · {room?.stats.connectedCount ?? 0} active
              </span>
            </div>
          </div>

          <div className="flex items-center gap-gutter-md">
            <div className="hidden sm:flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-surface-container border border-outline-variant">
              <span className="font-label text-label-md text-on-surface-variant">Score:</span>
              <span className="font-mono text-mono-md text-primary tabular-nums">
                {(me?.score ?? 0).toLocaleString()}
              </span>
            </div>
            <span className="font-label text-label-lg text-on-surface">
              {me?.name || session.displayName}
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-gutter-md md:px-page-margin py-gutter-xl flex flex-col gap-gutter-lg">
        {/* Progress Bar & Countdown Row */}
        <section className="flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="font-title text-title-lg text-on-surface tabular-nums">
                Question {questionNum} of {totalQuestions}
              </span>
              <span
                role="status"
                className="inline-flex items-center shrink-0 px-gutter-sm py-gutter-xs rounded-full bg-secondary-container text-on-secondary-container"
              >
                <span className="text-label-md">
                  {currentQuestion?.topic || 'Distributed Systems'}
                </span>
              </span>
              <span className="text-label-md text-on-surface-variant tabular-nums">
                {progressPct}% complete
              </span>
              {room?.paused && (
                <span className="inline-flex items-center px-gutter-sm py-gutter-xs rounded-full bg-tertiary-container text-on-tertiary-container text-label-md">
                  Paused by Host
                </span>
              )}
            </div>

            {/* Countdown Timer */}
            <div
              id="countdown-box"
              className={`flex items-center gap-gutter-sm px-gutter-md py-gutter-xs rounded-DEFAULT bg-surface-container border-2 transition-colors duration-state-change ${
                isWarning ? 'border-warning' : 'border-secondary'
              }`}
              aria-live="polite"
            >
              <span
                className={`material-symbols-outlined text-title-lg ${
                  isWarning ? 'text-warning' : 'text-secondary'
                }`}
                aria-hidden="true"
              >
                timer
              </span>
              <span
                id="countdown-value"
                className={`font-mono text-mono-lg tabular-nums ${
                  isWarning ? 'text-warning' : 'text-secondary'
                }`}
              >
                {formattedSeconds}
              </span>
            </div>
          </div>

          {/* Progress Bar */}
          <div
            className="w-full h-3 rounded-full bg-surface-container-high overflow-hidden"
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Quiz progress"
          >
            <div
              className="h-full rounded-full bg-secondary-container transition-all duration-surface-enter"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </section>

        {/* Question Card */}
        {room?.phase === 'LOBBY' ? (
          <article className="bg-surface-container border border-outline-variant rounded-lg p-gutter-xl flex flex-col items-start gap-gutter-md">
            <h1 className="font-headline text-headline-md text-on-surface">
              This room is currently in the Waiting Lobby
            </h1>
            <p className="text-body-md text-on-surface-variant">
              Launch the first question now or return to the waiting room until your host starts.
            </p>
            <div className="flex items-center gap-gutter-sm">
              <button
                type="button"
                onClick={() => void sendHostControl(room.code, 'launch')}
                className="px-gutter-lg py-gutter-sm min-h-[44px] rounded-DEFAULT bg-primary-container text-on-primary-container font-label text-label-lg hover:opacity-90 cursor-pointer"
              >
                Start Question 1
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/waiting')}
                className="px-gutter-lg py-gutter-sm min-h-[44px] rounded-DEFAULT bg-surface-container-high text-on-surface border border-outline-variant font-label text-label-lg hover:bg-surface-bright cursor-pointer"
              >
                Back to Waiting Room
              </button>
            </div>
          </article>
        ) : (
          <article className="bg-surface-container border border-outline-variant rounded-lg p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-xl">
            <div className="flex flex-col gap-gutter-sm">
              <span className="font-label text-label-md text-primary">
                {(room?.basePoints ?? 1000).toLocaleString()} Base Points · +
                {(room?.maxSpeedBonus ?? 500).toLocaleString()} Speed Bonus
              </span>
              <h1 className="font-display text-display-lg-mobile md:text-display-lg text-on-surface text-balance">
                {currentQuestion?.prompt || 'Loading question...'}
              </h1>
            </div>

            {/* Four Clickable Answer Cards */}
            <div
              className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md"
              role="radiogroup"
              aria-label="Answer options"
            >
              {OPTIONS.map((opt) => {
                const isSelected = activeSelection === opt;
                const showReveal = Boolean(lockedOption) || room?.phase !== 'QUESTION';
                const isCorrectOpt = currentQuestion?.correctOption === opt;

                let cardStyle =
                  'bg-surface-container-low border border-outline-variant hover:bg-surface-container-high hover:border-secondary';
                let letterStyle = 'bg-surface-container-highest text-secondary';

                if (showReveal && isCorrectOpt) {
                  cardStyle = 'bg-success-container border-2 border-success';
                  letterStyle = 'bg-success text-on-success';
                } else if (showReveal && isSelected && !isCorrectOpt) {
                  cardStyle = 'bg-error-container border-2 border-error';
                  letterStyle = 'bg-error text-on-error';
                } else if (isSelected) {
                  cardStyle = 'bg-surface-container-high border-2 border-primary';
                  letterStyle = 'bg-primary-container text-on-primary-container';
                }

                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={Boolean(lockedOption) || room?.phase !== 'QUESTION'}
                    onClick={() => setSelectedOption(opt)}
                    aria-pressed={isSelected}
                    className={`text-left rounded-md p-gutter-lg flex items-center justify-between gap-gutter-md focus-visible:outline-2 focus-visible:outline-primary transition-colors duration-state-change cursor-pointer disabled:cursor-default ${cardStyle}`}
                  >
                    <div className="flex items-start gap-gutter-md">
                      <span
                        className={`inline-flex items-center justify-center w-10 h-10 rounded-sm font-mono text-mono-md shrink-0 ${letterStyle}`}
                      >
                        {opt}
                      </span>
                      <span className="font-title text-title-md md:text-title-lg text-on-surface">
                        {currentQuestion?.options[opt] || ''}
                      </span>
                    </div>
                    {isSelected && (
                      <span
                        className={`material-symbols-outlined filled text-headline-sm shrink-0 ${
                          showReveal
                            ? isCorrectOpt
                              ? 'text-success'
                              : 'text-error'
                            : 'text-primary'
                        }`}
                        aria-hidden="true"
                      >
                        {showReveal && !isCorrectOpt ? 'cancel' : 'check_circle'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Lock Result Feedback */}
            {myResult && myResult.questionId === currentQuestion?.id && (
              <div
                role="status"
                className={`px-gutter-md py-gutter-sm rounded-DEFAULT flex flex-wrap items-center justify-between gap-gutter-sm ${
                  myResult.isCorrect
                    ? 'bg-success-container text-on-success-container'
                    : 'bg-error-container text-on-error-container'
                }`}
              >
                <span className="font-label text-label-lg">
                  {myResult.isCorrect
                    ? `Correct! +${myResult.pointsEarned.toLocaleString()} pts (+${myResult.speedBonus} speed bonus)`
                    : `Incorrect — Correct option was ${currentQuestion?.correctOption}`}
                </span>
                <span className="font-mono text-label-md tabular-nums">
                  {(myResult.responseMs / 1000).toFixed(1)}s response
                </span>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="px-gutter-md py-gutter-sm rounded-DEFAULT bg-error-container text-on-error-container text-body-md"
              >
                {errorMsg}
              </div>
            )}

            {/* Answer Submission Footer */}
            <footer className="pt-gutter-md border-t border-outline-variant flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-gutter-md">
              <span id="selection-status" className="text-body-md text-on-surface-variant tabular-nums">
                {activeSelection
                  ? `${lockedOption ? 'Locked' : 'Selected'}: Option ${activeSelection} · ${
                      room?.stats.lockedCurrentCount ?? 0
                    } / ${room?.stats.connectedCount ?? 0} players locked`
                  : `Select an option (A–D) · ${room?.stats.lockedCurrentCount ?? 0} / ${
                      room?.stats.connectedCount ?? 0
                    } players locked`}
              </span>
              <div className="flex items-center gap-gutter-sm">
                {lockedOption || room?.phase !== 'QUESTION' ? (
                  <button
                    type="button"
                    onClick={() => onNavigate('/leaderboard')}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm min-h-[48px] rounded-DEFAULT bg-primary-container text-on-primary-container font-label text-label-lg hover:opacity-90 transition-opacity duration-state-change cursor-pointer"
                  >
                    <span>View Live Leaderboard</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!activeSelection || locking}
                    onClick={handleLock}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm min-h-[48px] rounded-DEFAULT bg-primary-container text-on-primary-container font-label text-label-lg hover:opacity-90 disabled:opacity-50 transition-opacity duration-state-change cursor-pointer"
                  >
                    <span>{locking ? 'Locking...' : 'Lock Answer'}</span>
                  </button>
                )}
              </div>
            </footer>
          </article>
        )}
      </main>
    </div>
  );
}
