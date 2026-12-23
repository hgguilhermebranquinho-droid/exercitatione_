import { describe, it, expect } from 'vitest';
import { calculateStreaks } from './streaks';
import type { StudySession, Workout } from '../types/domain';

describe('calculateStreaks', () => {
  it('conta dia de descanso como dia válido para a chama de treino e mantém estudo independente', () => {
    const workouts: Workout[] = [
      { id: '1', title: 'Treino A', workoutDate: '2026-12-21', isRestDay: false, completed: true, restSeconds: 90, notes: '', exercises: [] },
      { id: '2', title: 'Descanso', workoutDate: '2026-12-22', isRestDay: true, completed: false, restSeconds: 90, notes: '', exercises: [] },
      { id: '3', title: 'Treino B', workoutDate: '2026-12-23', isRestDay: false, completed: true, restSeconds: 90, notes: '', exercises: [] },
    ];
    const study: StudySession[] = [
      { id: 's1', subject: 'Cálculo', sessionDate: '2026-12-23', durationMinutes: 60, completed: true, notes: '' },
    ];

    const res = calculateStreaks(workouts, study, '2026-12-23');
    expect(res.workoutStreak).toBe(3);
    expect(res.workoutLitToday).toBe(true);
    expect(res.studyStreak).toBe(1);
    expect(res.studyLitToday).toBe(true);
  });

  it('preserva a sequência de ontem quando hoje ainda está pendente', () => {
    const workouts: Workout[] = [
      { id: '1', title: 'Treino A', workoutDate: '2026-12-21', isRestDay: false, completed: true, restSeconds: 90, notes: '', exercises: [] },
      { id: '2', title: 'Treino B', workoutDate: '2026-12-22', isRestDay: false, completed: true, restSeconds: 90, notes: '', exercises: [] },
    ];

    const res = calculateStreaks(workouts, [], '2026-12-23');
    expect(res.workoutStreak).toBe(2);
    expect(res.workoutLitToday).toBe(false);
    expect(res.studyStreak).toBe(0);
  });
});
