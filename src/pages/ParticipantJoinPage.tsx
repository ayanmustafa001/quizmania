import { useEffect, useState, type FormEvent } from 'react';
import { TopNav, type AppRoute } from '../components/TopNav';
import { fetchRoom, joinRoom, type ClientSession } from '../lib/api';
import type { RoomSnapshot } from '../types';

interface ParticipantJoinPageProps {
  initialCode: string;
  session: ClientSession;
  onSessionChange: (next: Partial<ClientSession>) => void;
  onNavigate: (route: AppRoute, query?: string) => void;
}

export function ParticipantJoinPage({
  initialCode,
  session,
  onSessionChange,
  onNavigate,
}: ParticipantJoinPageProps) {
  const [code, setCode] = useState(initialCode || session.roomCode || 'QA-4829');
  const [displayName, setDisplayName] = useState(session.displayName || 'Maya Lin');
  const [previewRoom, setPreviewRoom] = useState<RoomSnapshot | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (initialCode) {
      setCode(initialCode.toUpperCase());
    }
  }, [initialCode]);

  useEffect(() => {
    const clean = code.trim().toUpperCase();
    if (clean.length < 4) {
      setPreviewRoom(null);
      setLookupError(null);
      return;
    }

    let cancelled = false;
    const handle = window.setTimeout(async () => {
      try {
        const snapshot = await fetchRoom(clean);
        if (!cancelled) {
          setPreviewRoom(snapshot);
          setLookupError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setPreviewRoom(null);
          setLookupError(err instanceof Error ? err.message : 'Room not found');
        }
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [code]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase();
    const cleanName = displayName.trim();
    if (!cleanCode) {
      setSubmitError('Please enter a competition code.');
      return;
    }
    if (!cleanName) {
      setSubmitError('Please enter your display name.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const existingId =
        session.roomCode === cleanCode && session.participantId ? session.participantId : undefined;
      const { participant, room } = await joinRoom(cleanCode, cleanName, existingId);
      onSessionChange({
        roomCode: room.code,
        participantId: participant.id,
        displayName: participant.name,
      });

      if (room.phase === 'QUESTION') {
        onNavigate('/quiz');
      } else if (room.phase === 'LEADERBOARD') {
        onNavigate('/leaderboard');
      } else if (room.phase === 'COMPLETED') {
        onNavigate('/results');
      } else {
        onNavigate('/waiting');
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to join room');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      <TopNav
        currentRoute="/join"
        onNavigate={onNavigate}
        rightSlot={
          <button
            type="button"
            onClick={() => onNavigate('/admin')}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm min-h-[40px] rounded-DEFAULT bg-surface-container-high text-on-surface border border-outline-variant font-label text-label-lg hover:bg-surface-bright transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Host Quiz</span>
          </button>
        }
      />

      <main className="flex-1 flex items-center justify-center px-gutter-md md:px-page-margin py-gutter-xl">
        <div className="w-full max-w-md flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs text-center">
            <h1 className="font-headline text-headline-lg text-on-surface">Join a competition</h1>
            <p className="text-body-md text-on-surface-variant">
              Enter the room code shared by your host and choose your display name.
            </p>
          </div>

          <article className="bg-surface-container border border-outline-variant rounded-lg p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg">
            <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-lg">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Competition code</span>
                <div className="relative flex items-center">
                  <span
                    className="material-symbols-outlined absolute left-3 text-outline pointer-events-none"
                    aria-hidden="true"
                  >
                    tag
                  </span>
                  <input
                    id="join-code-input"
                    type="text"
                    name="code"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="QA-4829"
                    aria-describedby="join-code-hint"
                    className="w-full min-h-[48px] pl-10 pr-gutter-md py-gutter-sm rounded-DEFAULT bg-surface-container-lowest border border-outline-variant text-on-surface placeholder:text-outline font-mono text-mono-md uppercase tracking-wider focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                  />
                </div>
                <span id="join-code-hint" className="text-label-md text-on-surface-variant">
                  6-character alphanumeric code from your host
                </span>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Your display name</span>
                <input
                  id="join-name-input"
                  type="text"
                  name="name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Enter your name"
                  aria-describedby="join-name-hint"
                  className="w-full min-h-[48px] px-gutter-md py-gutter-sm rounded-DEFAULT bg-surface-container-lowest border border-outline-variant text-on-surface placeholder:text-outline font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
                <span id="join-name-hint" className="text-label-md text-on-surface-variant">
                  Visible on the live leaderboard and final podium
                </span>
              </label>

              {/* Room Preview Strip */}
              <div className="bg-surface-container-low border border-outline-variant rounded-md p-gutter-md flex items-center justify-between gap-gutter-md">
                {previewRoom ? (
                  <div className="flex items-center gap-gutter-sm">
                    <span
                      role="status"
                      aria-label="Room active"
                      className="inline-block w-2.5 h-2.5 rounded-full bg-success shrink-0"
                    />
                    <div className="flex flex-col">
                      <span className="font-title text-title-md text-on-surface">
                        {previewRoom.title}
                      </span>
                      <span className="text-label-md text-on-surface-variant tabular-nums">
                        {previewRoom.stats.connectedCount} / {previewRoom.maxCapacity} players in lobby
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-gutter-sm">
                    <span
                      role="status"
                      aria-label="Room status"
                      className={`inline-block w-2.5 h-2.5 rounded-full shrink-0 ${
                        lookupError ? 'bg-error' : 'bg-outline'
                      }`}
                    />
                    <div className="flex flex-col">
                      <span className="font-title text-title-md text-on-surface">
                        {lookupError ? 'Room not found' : 'Checking room code...'}
                      </span>
                      <span className="text-label-md text-on-surface-variant">
                        {lookupError || 'Enter a valid code such as QA-4829'}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="px-gutter-md py-gutter-sm rounded-DEFAULT bg-error-container text-on-error-container text-body-md"
                >
                  {submitError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm min-h-[48px] rounded-DEFAULT bg-primary-container text-on-primary-container font-label text-label-lg hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-opacity duration-state-change cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  arrow_forward
                </span>
                <span>{submitting ? 'Joining Lobby...' : 'Enter Waiting Room'}</span>
              </button>
            </form>
          </article>

          <div className="text-center">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="text-label-lg text-on-surface-variant hover:text-on-surface cursor-pointer"
            >
              Back to QuizArena home
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
