import type { StreakResult, StudySession, Workout } from '../types/domain';

export function toIsoDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(iso: string, delta: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + delta);
  return toIsoDate(dt);
}

/**
 * Calcula as duas chamas independentes:
 * - Treino: dia com treino concluído OU dia de descanso (`isRestDay`) conta para a sequência.
 * - Estudo: dia com ao menos uma sessão concluída conta para a sequência.
 * Se o dia de hoje ainda estiver em aberto, a chama de ontem continua preservada.
 */
export function calculateStreaks(
  workouts: Workout[],
  studySessions: StudySession[],
  todayIso: string = toIsoDate()
): StreakResult {
  const validWorkoutDays = new Set<string>();
  const restDays = new Set<string>();

  for (const w of workouts) {
    if (w.completed || w.isRestDay) {
      validWorkoutDays.add(w.workoutDate);
    }
    if (w.isRestDay) {
      restDays.add(w.workoutDate);
    }
  }

  const validStudyDays = new Set<string>();
  for (const s of studySessions) {
    if (s.completed) validStudyDays.add(s.sessionDate);
  }

  const countChain = (days: Set<string>): number => {
    let cursor = todayIso;
    let streak = 0;
    if (!days.has(cursor)) {
      cursor = addDays(cursor, -1);
    }
    while (days.has(cursor)) {
      streak += 1;
      cursor = addDays(cursor, -1);
    }
    return streak;
  };

  return {
    workoutStreak: countChain(validWorkoutDays),
    workoutLitToday: validWorkoutDays.has(todayIso),
    workoutRestToday: restDays.has(todayIso),
    studyStreak: countChain(validStudyDays),
    studyLitToday: validStudyDays.has(todayIso),
  };
}
