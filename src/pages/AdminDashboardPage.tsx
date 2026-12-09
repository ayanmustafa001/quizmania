import { useEffect, useState } from 'react';
import { TopNav, type AppRoute } from '../components/TopNav';
import {
  createRoom,
  fetchRooms,
  sendHostControl,
  updateRoomConfig,
  type ClientSession,
} from '../lib/api';
import type { OptionKey, QuizQuestion, RoomSnapshot, RoomSummary } from '../types';

interface AdminDashboardPageProps {
  room: RoomSnapshot | null;
  session: ClientSession;
  onSessionChange: (next: Partial<ClientSession>) => void;
  onNavigate: (route: AppRoute, query?: string) => void;
}

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

export function AdminDashboardPage({
  room,
  session,
  onSessionChange,
  onNavigate,
}: AdminDashboardPageProps) {
  const [roomsList, setRoomsList] = useState<RoomSummary[]>([]);
  const [editingIndex, setEditingIndex] = useState<number>(0);
  const [draftTitle, setDraftTitle] = useState<string>('');
  const [draftBasePoints, setDraftBasePoints] = useState<number>(1000);
  const [draftMaxSpeedBonus, setDraftMaxSpeedBonus] = useState<number>(500);
  const [draftQuestion, setDraftQuestion] = useState<QuizQuestion | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  useEffect(() => {
    void fetchRooms()
      .then((res) => setRoomsList(res.rooms))
      .catch(() => {});
  }, [room?.code, room?.updatedAt]);

  // Sync local drafts when room switches or updates externally
  useEffect(() => {
    if (!room) return;
    setDraftTitle(room.title);
    setDraftBasePoints(room.basePoints);
    setDraftMaxSpeedBonus(room.maxSpeedBonus);
    const idx = Math.max(0, Math.min(editingIndex, room.questions.length - 1));
    setEditingIndex(idx);
    if (room.questions[idx]) {
      setDraftQuestion(structuredClone(room.questions[idx]));
    }
  }, [room?.code, room?.questions.length]);

  // Load selected question into editor when editingIndex changes
  useEffect(() => {
    if (!room) return;
    const q = room.questions[editingIndex];
    if (q) {
      setDraftQuestion(structuredClone(q));
    }
  }, [editingIndex, room?.code]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((current) => (current === msg ? null : current));
    }, 2600);
  };

  const handleControl = async (action: 'launch' | 'next' | 'pause' | 'resume' | 'end' | 'reset') => {
    if (!room) return;
    setBusyAction(action);
    try {
      await sendHostControl(room.code, action);
      const labelMap: Record<string, string> = {
        launch: 'Live competition launched at Question 1',
        next: 'Advanced to next stage',
        pause: 'Countdown timer paused',
        resume: 'Countdown timer resumed',
        end: 'Competition finalized and results published',
        reset: 'Room reset to waiting lobby',
      };
      showNotice(labelMap[action] || 'Updated');
    } finally {
      setBusyAction(null);
    }
  };

  const handleNewQuiz = async () => {
    setBusyAction('new-quiz');
    try {
      const created = await createRoom('New Live Quiz Competition', session.displayName || 'Quiz Host');
      onSessionChange({ roomCode: created.code });
      setEditingIndex(0);
      showNotice(`Created new room ${created.code}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleTitleBlur = async () => {
    if (!room) return;
    const clean = draftTitle.trim();
    if (clean && clean !== room.title) {
      await updateRoomConfig(room.code, { title: clean });
      showNotice('Competition title saved');
    }
  };

  const handleScoringBlur = async () => {
    if (!room) return;
    if (draftBasePoints !== room.basePoints || draftMaxSpeedBonus !== room.maxSpeedBonus) {
      await updateRoomConfig(room.code, {
        basePoints: Math.max(100, draftBasePoints),
        maxSpeedBonus: Math.max(0, draftMaxSpeedBonus),
      });
      showNotice('Scoring rules updated');
    }
  };

  const handleSaveQuestion = async () => {
    if (!room || !draftQuestion) return;
    setBusyAction('save-question');
    try {
      const nextQuestions = room.questions.map((q, idx) =>
        idx === editingIndex ? draftQuestion : q,
      );
      await updateRoomConfig(room.code, { questions: nextQuestions });
      showNotice(`Question ${editingIndex + 1} saved`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddQuestion = async () => {
    if (!room) return;
    setBusyAction('add-question');
    try {
      const newQ: QuizQuestion = {
        id: `q-${Date.now()}`,
        topic: 'General',
        prompt: 'New competition question prompt',
        options: {
          A: 'First answer choice',
          B: 'Second answer choice',
          C: 'Third answer choice',
          D: 'Fourth answer choice',
        },
        correctOption: 'A',
        timerSeconds: room.questionTimerSeconds,
      };
      const nextQuestions = [...room.questions, newQ];
      await updateRoomConfig(room.code, { questions: nextQuestions });
      setEditingIndex(nextQuestions.length - 1);
      setDraftQuestion(newQ);
      showNotice(`Added Question ${nextQuestions.length}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteQuestion = async (indexToRemove: number) => {
    if (!room || room.questions.length <= 1) return;
    const nextQuestions = room.questions.filter((_, idx) => idx !== indexToRemove);
    await updateRoomConfig(room.code, { questions: nextQuestions });
    const nextIdx = Math.max(0, Math.min(editingIndex, nextQuestions.length - 1));
    setEditingIndex(nextIdx);
    showNotice('Question removed');
  };

  const statusText =
    room?.phase === 'QUESTION'
      ? room.paused
        ? `Paused · Q${room.currentQuestionIndex + 1}`
        : `Live · Q${room.currentQuestionIndex + 1} (${room.remainingSeconds}s)`
      : room?.phase === 'LEADERBOARD'
        ? `Leaderboard · After Q${room.currentQuestionIndex + 1}`
        : room?.phase === 'COMPLETED'
          ? 'Completed'
          : 'Lobby Ready';

  const connectedCount = room?.stats.connectedCount ?? 0;
  const maxCapacity = room?.maxCapacity ?? 500;
  const capacityPct = Math.round((connectedCount / Math.max(1, maxCapacity)) * 1000) / 10;

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      <TopNav
        currentRoute="/admin"
        onNavigate={onNavigate}
        rightSlot={
          <>
            <span className="hidden sm:inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-surface-container border border-outline-variant font-mono text-label-md text-on-surface tabular-nums whitespace-nowrap">
              {room?.code || 'QA-4829'} · {connectedCount}/{maxCapacity}
            </span>
            <button
              type="button"
              onClick={() => handleControl('launch')}
              disabled={busyAction === 'launch'}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm min-h-[40px] rounded-DEFAULT bg-primary-container text-on-primary-container font-label text-label-lg hover:opacity-90 transition-opacity duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                play_arrow
              </span>
              <span>Launch Live</span>
            </button>
          </>
        }
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md md:px-page-margin py-gutter-xl flex flex-col gap-gutter-xl">
        {/* Top Live Control Bar */}
        <section className="bg-surface-container border border-outline-variant rounded-lg p-gutter-lg flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <h1 className="font-headline text-headline-md md:text-headline-lg text-on-surface">
                Organizer Dashboard
              </h1>
              <span
                role="status"
                className="inline-flex items-center shrink-0 px-gutter-sm py-gutter-xs rounded-full bg-secondary-container text-on-secondary-container"
              >
                <span className="text-label-md tabular-nums">{statusText}</span>
              </span>
              {notice && (
                <span className="text-label-md text-success">{notice}</span>
              )}
            </div>
            <p className="text-body-md text-on-surface-variant">
              Create quizzes, manage questions, control live competition pacing, and monitor real-time participant statistics.
            </p>
          </div>

          {/* Live Session Controls */}
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => handleControl('next')}
              disabled={busyAction !== null}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm min-h-[40px] rounded-DEFAULT bg-secondary-container text-on-secondary-container font-label text-label-lg hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                skip_next
              </span>
              <span>Next Question</span>
            </button>

            {room?.paused ? (
              <button
                type="button"
                onClick={() => handleControl('resume')}
                disabled={room?.phase !== 'QUESTION'}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm min-h-[40px] rounded-DEFAULT bg-surface-container-high text-on-surface border border-outline-variant font-label text-label-lg hover:bg-surface-bright disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  play_arrow
                </span>
                <span>Resume Timer</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleControl('pause')}
                disabled={room?.phase !== 'QUESTION'}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm min-h-[40px] rounded-DEFAULT bg-surface-container-high text-on-surface border border-outline-variant font-label text-label-lg hover:bg-surface-bright disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  pause
                </span>
                <span>Pause Timer</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleControl('end')}
              disabled={room?.phase === 'COMPLETED'}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm min-h-[40px] rounded-DEFAULT bg-error-container text-on-error-container font-label text-label-lg hover:opacity-90 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                stop_circle
              </span>
              <span>End Quiz</span>
            </button>

            {room?.phase !== 'LOBBY' && (
              <button
                type="button"
                onClick={() => handleControl('reset')}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm min-h-[40px] rounded-DEFAULT bg-surface-container-high text-on-surface border border-outline-variant font-label text-label-lg hover:bg-surface-bright whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Reset Lobby</span>
              </button>
            )}
          </div>
        </section>

        {/* Participant Statistics Row */}
        <section
          aria-label="Participant Statistics"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch"
        >
          <article className="h-full bg-surface-container border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-xs">
            <header className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-md text-on-surface-variant">
                Connected Players
              </span>
              <span className="material-symbols-outlined text-secondary" aria-hidden="true">
                groups
              </span>
            </header>
            <span className="font-mono text-mono-lg text-on-surface tabular-nums">
              {connectedCount} / {maxCapacity}
            </span>
            <span className="text-label-md text-success tabular-nums">
              {capacityPct}% capacity · live WebSocket
            </span>
          </article>

          <article className="h-full bg-surface-container border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-xs">
            <header className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-md text-on-surface-variant">
                Answers Locked (Q{(room?.currentQuestionIndex ?? 0) + 1})
              </span>
              <span className="material-symbols-outlined text-primary" aria-hidden="true">
                check_circle
              </span>
            </header>
            <span className="font-mono text-mono-lg text-primary tabular-nums">
              {room?.stats.lockedCurrentCount ?? 0} / {connectedCount}
            </span>
            <span className="text-label-md text-on-surface-variant tabular-nums">
              {room?.stats.responseRatePercent ?? 0}% response rate
            </span>
          </article>

          <article className="h-full bg-surface-container border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-xs">
            <header className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-md text-on-surface-variant">
                Average Accuracy
              </span>
              <span className="material-symbols-outlined text-success" aria-hidden="true">
                analytics
              </span>
            </header>
            <span className="font-mono text-mono-lg text-success tabular-nums">
              {room?.stats.averageAccuracyPercent ?? 0}%
            </span>
            <span className="text-label-md text-on-surface-variant tabular-nums">
              Across {room?.totalQuestions ?? 0} configured questions
            </span>
          </article>

          <article className="h-full bg-surface-container border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-xs">
            <header className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-md text-on-surface-variant">
                Median Response
              </span>
              <span className="material-symbols-outlined text-secondary" aria-hidden="true">
                speed
              </span>
            </header>
            <span className="font-mono text-mono-lg text-on-surface tabular-nums">
              {room?.stats.medianResponseSeconds ? `${room.stats.medianResponseSeconds}s` : '—'}
            </span>
            <span className="text-label-md text-on-surface-variant tabular-nums">
              Out of {room?.questionTimerSeconds ?? 20}s question timer
            </span>
          </article>
        </section>

        {/* Main 12-Column Admin Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          {/* Left Column: Competition Setup, Timer & Scoring Rules */}
          <section className="lg:col-span-5 flex flex-col gap-gutter-lg">
            {/* Competition Creation Card */}
            <article className="bg-surface-container border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
              <header className="flex items-center justify-between gap-gutter-sm">
                <h2 className="font-title text-title-lg text-on-surface">Quiz Creation &amp; Setup</h2>
                <div className="flex items-center gap-gutter-sm">
                  <span className="font-mono text-mono-md text-primary tabular-nums">
                    {room?.code || 'QA-4829'}
                  </span>
                  <button
                    type="button"
                    onClick={handleNewQuiz}
                    disabled={busyAction === 'new-quiz'}
                    className="text-label-md text-secondary hover:underline whitespace-nowrap cursor-pointer"
                  >
                    + New Quiz
                  </button>
                </div>
              </header>

              {roomsList.length > 1 && (
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface-variant">
                    Active Room
                  </span>
                  <select
                    value={room?.code || ''}
                    onChange={(e) => {
                      onSessionChange({ roomCode: e.target.value });
                      setEditingIndex(0);
                    }}
                    className="w-full min-h-[40px] px-gutter-md py-gutter-xs rounded-DEFAULT bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:outline-none"
                  >
                    {roomsList.map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.code} — {r.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Competition Title</span>
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  onBlur={handleTitleBlur}
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-DEFAULT bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">Max Capacity</span>
                  <select
                    value={room?.maxCapacity ?? 500}
                    onChange={(e) => {
                      if (!room) return;
                      void updateRoomConfig(room.code, { maxCapacity: Number(e.target.value) });
                      showNotice('Max capacity updated');
                    }}
                    className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-DEFAULT bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                  >
                    <option value={500}>500 Participants</option>
                    <option value={250}>250 Participants</option>
                    <option value={100}>100 Participants</option>
                  </select>
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">Question Timer</span>
                  <select
                    value={room?.questionTimerSeconds ?? 20}
                    onChange={(e) => {
                      if (!room) return;
                      void updateRoomConfig(room.code, {
                        questionTimerSeconds: Number(e.target.value),
                      });
                      showNotice('Default question timer updated');
                    }}
                    className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-DEFAULT bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                  >
                    <option value={20}>20 Seconds</option>
                    <option value={15}>15 Seconds</option>
                    <option value={30}>30 Seconds</option>
                  </select>
                </label>
              </div>
            </article>

            {/* Scoring Rules Card */}
            <article className="bg-surface-container border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
              <header className="flex items-center justify-between gap-gutter-sm">
                <h2 className="font-title text-title-lg text-on-surface">Scoring Rules</h2>
                <span className="material-symbols-outlined text-secondary" aria-hidden="true">
                  tune
                </span>
              </header>

              <div className="grid grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">Base Points</span>
                  <input
                    type="number"
                    min={100}
                    max={10000}
                    step={50}
                    value={draftBasePoints}
                    onChange={(e) => setDraftBasePoints(Number(e.target.value))}
                    onBlur={handleScoringBlur}
                    className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-DEFAULT bg-surface-container-lowest border border-outline-variant text-on-surface font-mono text-mono-md tabular-nums focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">Max Speed Bonus</span>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    step={50}
                    value={draftMaxSpeedBonus}
                    onChange={(e) => setDraftMaxSpeedBonus(Number(e.target.value))}
                    onBlur={handleScoringBlur}
                    className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-DEFAULT bg-surface-container-lowest border border-outline-variant text-on-surface font-mono text-mono-md tabular-nums focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                  />
                </label>
              </div>

              <div className="flex flex-col gap-gutter-sm pt-gutter-xs">
                <label className="flex items-center justify-between gap-gutter-md cursor-pointer">
                  <span className="text-body-md text-on-surface">
                    Enable streak multiplier (up to 1.5x)
                  </span>
                  <input
                    type="checkbox"
                    checked={room?.streakMultiplierEnabled ?? true}
                    onChange={(e) => {
                      if (!room) return;
                      void updateRoomConfig(room.code, {
                        streakMultiplierEnabled: e.target.checked,
                      });
                    }}
                    className="w-5 h-5 rounded-sm bg-surface-container-lowest border-outline-variant text-primary-container focus:ring-primary accent-[#7C3AED]"
                  />
                </label>
                <label className="flex items-center justify-between gap-gutter-md cursor-pointer">
                  <span className="text-body-md text-on-surface">
                    Show live leaderboard after each round
                  </span>
                  <input
                    type="checkbox"
                    checked={room?.showLeaderboardAfterRound ?? true}
                    onChange={(e) => {
                      if (!room) return;
                      void updateRoomConfig(room.code, {
                        showLeaderboardAfterRound: e.target.checked,
                      });
                    }}
                    className="w-5 h-5 rounded-sm bg-surface-container-lowest border-outline-variant text-primary-container focus:ring-primary accent-[#7C3AED]"
                  />
                </label>
              </div>
            </article>
          </section>

          {/* Right Column: Question Editor & Question Bank */}
          <section className="lg:col-span-7 flex flex-col gap-gutter-lg">
            {/* Active Question Editor */}
            {draftQuestion && (
              <article className="bg-surface-container border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
                <header className="flex items-center justify-between gap-gutter-md">
                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-primary tabular-nums">
                      Editing Question {editingIndex + 1} of {room?.questions.length ?? 0}
                    </span>
                    <h2 className="font-title text-title-lg text-on-surface">Question Editor</h2>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddQuestion}
                    disabled={busyAction === 'add-question'}
                    className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs min-h-[40px] rounded-DEFAULT bg-surface-container-high text-on-surface border border-outline-variant font-label text-label-md hover:bg-surface-bright whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      add
                    </span>
                    <span>Add Question</span>
                  </button>
                </header>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">Question Prompt</span>
                  <textarea
                    rows={2}
                    value={draftQuestion.prompt}
                    onChange={(e) =>
                      setDraftQuestion({ ...draftQuestion, prompt: e.target.value })
                    }
                    className="w-full px-gutter-md py-gutter-sm rounded-DEFAULT bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                  {OPTION_KEYS.map((key) => {
                    const isCorrect = draftQuestion.correctOption === key;
                    return (
                      <div
                        key={key}
                        className={`flex items-center gap-gutter-sm rounded-DEFAULT p-gutter-sm border ${
                          isCorrect
                            ? 'bg-success-container border-success'
                            : 'bg-surface-container-low border-outline-variant'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setDraftQuestion({ ...draftQuestion, correctOption: key })
                          }
                          title={`Mark Option ${key} as correct answer`}
                          className={`font-mono text-mono-md px-gutter-xs rounded-sm cursor-pointer shrink-0 ${
                            isCorrect
                              ? 'text-on-success-container font-bold'
                              : 'text-on-surface-variant hover:text-on-surface'
                          }`}
                        >
                          {key}
                        </button>
                        <input
                          type="text"
                          value={draftQuestion.options[key]}
                          onChange={(e) =>
                            setDraftQuestion({
                              ...draftQuestion,
                              options: { ...draftQuestion.options, [key]: e.target.value },
                            })
                          }
                          className={`w-full bg-transparent border-0 font-body text-body-md focus:ring-0 focus:outline-none p-0 ${
                            isCorrect ? 'text-on-success-container' : 'text-on-surface'
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>

                <footer className="pt-gutter-sm border-t border-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
                  <div className="flex items-center gap-gutter-md">
                    <span className="text-label-md text-success">
                      Correct answer: Option {draftQuestion.correctOption} (click A–D to change)
                    </span>
                  </div>
                  <div className="flex items-center gap-gutter-sm">
                    {(room?.questions.length ?? 0) > 1 && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteQuestion(editingIndex)}
                        className="px-gutter-md py-gutter-sm min-h-[40px] rounded-DEFAULT bg-surface-container-high text-error border border-outline-variant font-label text-label-md hover:bg-surface-bright cursor-pointer"
                      >
                        Delete
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSaveQuestion}
                      disabled={busyAction === 'save-question'}
                      className="px-gutter-md py-gutter-sm min-h-[40px] rounded-DEFAULT bg-primary-container text-on-primary-container font-label text-label-lg hover:opacity-90 cursor-pointer"
                    >
                      {busyAction === 'save-question' ? 'Saving...' : 'Save Question'}
                    </button>
                  </div>
                </footer>
              </article>
            )}

            {/* Question Queue Table */}
            <div className="w-full overflow-x-auto bg-surface-container border border-outline-variant rounded-lg">
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface-container-high border-b border-outline-variant">
                  <tr>
                    <th scope="col" className="px-gutter-md py-gutter-sm text-on-surface-variant">
                      <span className="font-label text-label-md">#</span>
                    </th>
                    <th scope="col" className="px-gutter-md py-gutter-sm text-on-surface-variant">
                      <span className="font-label text-label-md">Question</span>
                    </th>
                    <th scope="col" className="px-gutter-md py-gutter-sm text-on-surface-variant">
                      <span className="font-label text-label-md">Timer</span>
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-gutter-sm text-on-surface-variant text-right"
                    >
                      <span className="font-label text-label-md">Action</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {(room?.questions ?? []).map((q, idx) => {
                    const isEditing = idx === editingIndex;
                    const isLiveNow =
                      room?.phase === 'QUESTION' && room.currentQuestionIndex === idx;
                    return (
                      <tr
                        key={q.id}
                        className={
                          isEditing
                            ? 'bg-surface-container-highest'
                            : 'hover:bg-surface-container-high'
                        }
                      >
                        <td
                          className={`px-gutter-md py-gutter-sm font-mono tabular-nums ${
                            isEditing ? 'text-primary' : 'text-on-surface-variant'
                          }`}
                        >
                          <span>Q{idx + 1}</span>
                        </td>
                        <td className="px-gutter-md py-gutter-sm text-on-surface max-w-md">
                          <span
                            className={`block truncate ${
                              isEditing
                                ? 'font-title text-title-md text-primary'
                                : 'text-body-md text-on-surface'
                            }`}
                          >
                            {q.prompt}
                          </span>
                        </td>
                        <td className="px-gutter-md py-gutter-sm font-mono tabular-nums text-on-surface-variant">
                          <span className="text-body-md">
                            {q.timerSeconds ?? room?.questionTimerSeconds ?? 20}s
                          </span>
                        </td>
                        <td className="px-gutter-md py-gutter-sm text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-gutter-sm">
                            <button
                              type="button"
                              onClick={() => {
                                if (!room) return;
                                void sendHostControl(room.code, 'jump', idx);
                                showNotice(`Jumped live session to Q${idx + 1}`);
                              }}
                              className={`text-label-md hover:underline cursor-pointer ${
                                isLiveNow ? 'text-success' : 'text-on-surface-variant'
                              }`}
                            >
                              {isLiveNow ? 'Live' : 'Run'}
                            </button>
                            {isEditing ? (
                              <span className="text-label-md text-primary">Editing</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setEditingIndex(idx)}
                                className="text-label-md text-secondary hover:underline cursor-pointer"
                              >
                                Edit
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
