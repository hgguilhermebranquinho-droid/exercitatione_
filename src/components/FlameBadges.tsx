import type { StreakResult } from '../types/domain';
import { CartoonStudyFlame, CartoonWorkoutFlame } from './CartoonArt';

interface FlameBadgesProps {
  streaks: StreakResult;
  compact?: boolean;
}

export function FlameBadges({ streaks, compact = false }: FlameBadgesProps) {
  return (
    <div className={`flex items-center ${compact ? 'gap-1.5' : 'gap-2.5'}`} aria-label="Sequências diárias">
      <div
        title={`Treino: ${streaks.workoutStreak} dia(s) seguido(s)${
          streaks.workoutRestToday ? ' (dia de descanso conta!)' : ''
        }`}
        className={`flex items-center gap-1.5 rounded-full border-2 border-[var(--cartoon-border)] shadow-[0_2px_0_var(--cartoon-shadow)] transition-colors ${
          compact ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-sm'
        } ${
          streaks.workoutStreak > 0
            ? 'bg-[var(--workout-soft)] text-[var(--workout-ink)]'
            : 'bg-[var(--surface-muted)] text-[var(--ink-muted)]'
        }`}
      >
        <CartoonWorkoutFlame
          lit={streaks.workoutLitToday || streaks.workoutStreak > 0}
          className={`${compact ? 'h-4 w-4' : 'h-5 w-5'} ${streaks.workoutLitToday ? 'flame-active' : ''}`}
        />
        <span className="font-mono-tabular font-bold">{streaks.workoutStreak}</span>
        {!compact && <span className="text-xs font-bold">Treino</span>}
      </div>

      <div
        title={`Estudo: ${streaks.studyStreak} dia(s) seguido(s)`}
        className={`flex items-center gap-1.5 rounded-full border-2 border-[var(--cartoon-border)] shadow-[0_2px_0_var(--cartoon-shadow)] transition-colors ${
          compact ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-sm'
        } ${
          streaks.studyStreak > 0
            ? 'bg-[var(--finance-soft)] text-[var(--finance-ink)]'
            : 'bg-[var(--surface-muted)] text-[var(--ink-muted)]'
        }`}
      >
        <CartoonStudyFlame
          lit={streaks.studyLitToday || streaks.studyStreak > 0}
          className={`${compact ? 'h-4 w-4' : 'h-5 w-5'} ${streaks.studyLitToday ? 'flame-active' : ''}`}
        />
        <span className="font-mono-tabular font-bold">{streaks.studyStreak}</span>
        {!compact && <span className="text-xs font-bold">Estudo</span>}
      </div>
    </div>
  );
}
