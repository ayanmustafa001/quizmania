import { useCallback, useEffect, useState } from 'react';
import type { AppRoute } from './components/TopNav';
import { useQuizRoom } from './hooks/useQuizRoom';
import { getSavedSession, saveSession, type ClientSession } from './lib/api';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { LandingPage } from './pages/LandingPage';
import { LiveLeaderboardPage } from './pages/LiveLeaderboardPage';
import { LiveQuizPage } from './pages/LiveQuizPage';
import { ParticipantJoinPage } from './pages/ParticipantJoinPage';
import { ResultsPage } from './pages/ResultsPage';
import { WaitingRoomPage } from './pages/WaitingRoomPage';

const VALID_ROUTES: AppRoute[] = [
  '/',
  '/join',
  '/waiting',
  '/quiz',
  '/leaderboard',
  '/results',
  '/admin',
];

function parseLocation(): { route: AppRoute; codeParam: string } {
  const path = window.location.pathname as AppRoute;
  const route = VALID_ROUTES.includes(path) ? path : '/';
  const params = new URLSearchParams(window.location.search);
  const codeParam = (params.get('code') || '').trim().toUpperCase();
  return { route, codeParam };
}

export default function App() {
  const [loc, setLoc] = useState(parseLocation);
  const [session, setSession] = useState<ClientSession>(() => getSavedSession());

  useEffect(() => {
    const onPopState = () => {
      setLoc(parseLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const activeCode = loc.codeParam || session.roomCode || 'QA-4829';
  const { room } = useQuizRoom(activeCode, session.participantId || undefined);

  const handleSessionChange = useCallback((next: Partial<ClientSession>) => {
    setSession(saveSession(next));
  }, []);

  const handleNavigate = useCallback((route: AppRoute, query = '') => {
    const target = `${route}${query}`;
    if (window.location.pathname + window.location.search !== target) {
      window.history.pushState({}, '', target);
    }
    setLoc(parseLocation());
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  switch (loc.route) {
    case '/join':
      return (
        <ParticipantJoinPage
          initialCode={loc.codeParam}
          session={session}
          onSessionChange={handleSessionChange}
          onNavigate={handleNavigate}
        />
      );
    case '/waiting':
      return (
        <WaitingRoomPage
          room={room}
          session={session}
          onNavigate={handleNavigate}
        />
      );
    case '/quiz':
      return (
        <LiveQuizPage
          room={room}
          session={session}
          onSessionChange={handleSessionChange}
          onNavigate={handleNavigate}
        />
      );
    case '/leaderboard':
      return (
        <LiveLeaderboardPage
          room={room}
          session={session}
          onNavigate={handleNavigate}
        />
      );
    case '/results':
      return (
        <ResultsPage
          room={room}
          session={session}
          onNavigate={handleNavigate}
        />
      );
    case '/admin':
      return (
        <AdminDashboardPage
          room={room}
          session={session}
          onSessionChange={handleSessionChange}
          onNavigate={handleNavigate}
        />
      );
    case '/':
    default:
      return <LandingPage room={room} onNavigate={handleNavigate} />;
  }
}
