import type { ReactNode } from 'react';

export type AppRoute =
  | '/'
  | '/join'
  | '/waiting'
  | '/quiz'
  | '/leaderboard'
  | '/results'
  | '/admin';

interface TopNavProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute, query?: string) => void;
  rightSlot?: ReactNode;
}

export function TopNav({ currentRoute, onNavigate, rightSlot }: TopNavProps) {
  const navItems: Array<{ route: AppRoute; label: string }> = [
    { route: '/', label: 'Overview' },
    { route: '/join', label: 'Join Room' },
    { route: '/leaderboard', label: 'Leaderboard' },
    { route: '/admin', label: 'Admin Console' },
  ];

  return (
    <header className="sticky top-0 z-30 bg-surface-container-lowest border-b border-outline-variant">
      <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin h-16 flex items-center justify-between gap-gutter-md">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="flex items-center gap-gutter-sm text-on-surface shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded-sm"
        >
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-DEFAULT bg-primary-container text-on-primary-container">
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              bolt
            </span>
          </span>
          <span className="font-headline text-headline-sm tracking-tight whitespace-nowrap shrink-0">
            QuizArena
          </span>
        </button>

        <nav aria-label="Primary" className="hidden md:flex items-center gap-gutter-lg">
          {navItems.map((item) => {
            const isActive = currentRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => onNavigate(item.route)}
                className={`font-label text-label-lg whitespace-nowrap shrink-0 transition-colors duration-state-change cursor-pointer ${
                  isActive
                    ? 'text-primary border-b-2 border-primary py-1'
                    : 'text-on-surface-variant hover:text-on-surface py-1'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-gutter-sm shrink-0">{rightSlot}</div>
      </div>
    </header>
  );
}
