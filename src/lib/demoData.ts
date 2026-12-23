import type { AppState, CalendarColors } from '../types/domain';
import { addDays, toIsoDate } from './streaks';

export const DEFAULT_CALENDAR_COLORS: CalendarColors = {
  workout: '#60A5FA',
  workoutRest: '#BAE6FD',
  study: '#5EEAD4',
  simulado: '#7DD3FC',
  redacao: '#FDA4AF',
  prova: '#D8B4FE',
  financeIncome: '#86EFAC',
  financeExpense: '#FDE68A',
  calendarHighlight: '#DBEAFE',
};

export function resolveCalendarColors(custom?: Partial<CalendarColors>): CalendarColors {
  return { ...DEFAULT_CALENDAR_COLORS, ...(custom ?? {}) };
}

export function buildEmptyState(displayName = 'Usuário'): AppState {
  return {
    preferences: {
      displayName,
      defaultRestSeconds: 90,
      studyReminderTime: '08:00',
      calendarColors: { ...DEFAULT_CALENDAR_COLORS },
    },
    readingItems: [],
    studySchedules: [],
    studySessions: [],
    studyAssessments: [],
    workouts: [],
    runningLogs: [],
    weeklyActivities: [],
    transactions: [],
    fixedCosts: [],
  };
}

export function buildDemoState(displayName = 'Guilherme'): AppState {
  const today = toIsoDate();
  const ym = today.slice(0, 7);

  return {
    preferences: {
      displayName,
      defaultRestSeconds: 90,
      studyReminderTime: '08:00',
      calendarColors: { ...DEFAULT_CALENDAR_COLORS },
    },
    readingItems: [
      {
        id: 'rd-1',
        title: 'Vagabond',
        author: 'Takehiko Inoue',
        kind: 'manga',
        status: 'lendo',
        coverUrl: null,
        screenshotUrl: null,
        progressUnit: 'capitulo',
        currentProgress: 214,
        totalProgress: 327,
        lastReadAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
        notes: [
          {
            id: 'rn-1',
            readingItemId: 'rd-1',
            kind: 'nota',
            content: 'Arco da fazenda — pausar para reler o diálogo antes do duelo.',
            createdAt: addDays(today, -1),
          },
          {
            id: 'rn-2',
            readingItemId: 'rd-1',
            kind: 'lembrete',
            content: 'Retomar à noite após o treino de costas.',
            remindOn: today,
            createdAt: today,
          },
        ],
      },
      {
        id: 'rd-2',
        title: 'Hábitos Atômicos',
        author: 'James Clear',
        kind: 'livro',
        status: 'lendo',
        coverUrl: null,
        screenshotUrl: null,
        progressUnit: 'pagina',
        currentProgress: 164,
        totalProgress: 320,
        lastReadAt: new Date(Date.now() - 26 * 3600 * 1000).toISOString(),
        notes: [],
      },
    ],
    studySchedules: [
      { id: 'sc-1', subject: 'Arquitetura & APIs REST', dayOfWeek: 1, startTime: '08:00', endTime: '09:30', colorHex: '#0F766E' },
      { id: 'sc-2', subject: 'TypeScript Avançado', dayOfWeek: 2, startTime: '08:00', endTime: '09:30', colorHex: '#14B8A6' },
      { id: 'sc-3', subject: 'Segurança Web & OWASP', dayOfWeek: 3, startTime: '08:30', endTime: '10:00', colorHex: '#0F766E' },
      { id: 'sc-4', subject: 'Banco de Dados & RLS', dayOfWeek: 4, startTime: '08:00', endTime: '09:30', colorHex: '#14B8A6' },
      { id: 'sc-5', subject: 'Redação & Argumentação', dayOfWeek: 5, startTime: '07:30', endTime: '09:00', colorHex: '#0F766E' },
    ],
    studySessions: [
      { id: 'ss-1', subject: 'Arquitetura & APIs REST', sessionDate: addDays(today, -3), startTime: '08:00', durationMinutes: 90, completed: true, colorHex: '#A855F7', notes: '' },
      { id: 'ss-2', subject: 'Segurança Web & OWASP', sessionDate: addDays(today, -2), startTime: '08:30', durationMinutes: 90, completed: true, colorHex: '#FB923C', notes: '' },
      { id: 'ss-3', subject: 'Banco de Dados & RLS', sessionDate: addDays(today, -1), startTime: '08:00', durationMinutes: 60, completed: true, colorHex: '#38BDF8', notes: '' },
      { id: 'ss-4', subject: 'Revisão & Simulado', sessionDate: today, startTime: '08:30', durationMinutes: 60, completed: false, colorHex: '#A855F7', notes: '' },
    ],
    studyAssessments: [
      {
        id: 'as-1',
        kind: 'simulado',
        title: 'Simulado Geral #04',
        assessmentDate: addDays(today, -2),
        correctCount: 74,
        totalQuestions: 90,
        score: null,
        notes: 'Atenção extra em interpretação de gráficos.',
      },
      {
        id: 'as-2',
        kind: 'redacao',
        title: 'Redação: IA e Mercado de Trabalho',
        assessmentDate: addDays(today, -1),
        correctCount: null,
        totalQuestions: null,
        score: 920,
        notes: 'Ótima coesão na conclusão.',
      },
      {
        id: 'as-3',
        kind: 'prova',
        title: 'Prova Oficial — Algoritmos',
        assessmentDate: addDays(today, 4),
        correctCount: null,
        totalQuestions: null,
        score: null,
        notes: 'Levar calculadora científica.',
      },
    ],
    workouts: [
      {
        id: 'wk-1',
        title: 'Push A — Peito & Ombros',
        workoutDate: addDays(today, -6),
        isRestDay: false,
        completed: true,
        restSeconds: 90,
        notes: '',
        exercises: [
          {
            id: 'ex-1a',
            name: 'Supino Reto Barra',
            muscleGroup: 'Peito',
            sortOrder: 0,
            sets: [
              { id: 'st-1a1', setNumber: 1, weightKg: 72.5, reps: 10, completed: true },
              { id: 'st-1a2', setNumber: 2, weightKg: 77.5, reps: 8, completed: true },
            ],
          },
        ],
      },
      {
        id: 'wk-2',
        title: 'Dia de Descanso',
        workoutDate: addDays(today, -1),
        isRestDay: true,
        completed: false,
        restSeconds: 90,
        notes: 'Recuperação ativa',
        exercises: [],
      },
      {
        id: 'wk-today',
        title: 'Push A — Peito & Ombros',
        workoutDate: today,
        isRestDay: false,
        completed: false,
        restSeconds: 90,
        notes: '',
        exercises: [
          {
            id: 'ex-t1',
            name: 'Supino Reto Barra',
            muscleGroup: 'Peito',
            sortOrder: 0,
            sets: [
              { id: 'st-t1', setNumber: 1, weightKg: 75, reps: 10, completed: true },
              { id: 'st-t2', setNumber: 2, weightKg: 80, reps: 8, completed: false },
            ],
          },
          {
            id: 'ex-t2',
            name: 'Desenvolvimento Halteres',
            muscleGroup: 'Ombros',
            sortOrder: 1,
            sets: [
              { id: 'st-t3', setNumber: 1, weightKg: 24, reps: 10, completed: false },
            ],
          },
        ],
      },
      {
        id: 'wk-next',
        title: 'Pull — Costas & Bíceps',
        workoutDate: addDays(today, 2),
        isRestDay: false,
        completed: false,
        restSeconds: 90,
        notes: '',
        exercises: [
          {
            id: 'ex-n1',
            name: 'Remada Curvada',
            muscleGroup: 'Costas',
            sortOrder: 0,
            sets: [{ id: 'st-n1', setNumber: 1, weightKg: 60, reps: 10, completed: false }],
          },
        ],
      },
    ],
    runningLogs: [
      { id: 'run-1', runDate: addDays(today, -2), distanceKm: 5.2, durationMinutes: 28, notes: 'Ritmo leve no parque' },
      { id: 'run-2', runDate: today, distanceKm: 3.5, durationMinutes: 18, notes: 'Tiro curto pós-treino' },
    ],
    weeklyActivities: [
      { id: 'wa-1', title: 'Revisão Matemática', activityDate: today, timeSlot: '09:00', colorHex: '#A855F7' },
      { id: 'wa-2', title: 'Treino Superior', activityDate: today, timeSlot: '18:00', colorHex: '#60A5FA' },
      { id: 'wa-3', title: 'Leitura de Mangá', activityDate: addDays(today, 1), timeSlot: '21:00', colorHex: '#34D399' },
    ],
    transactions: [
      { id: 'tx-1', type: 'entrada', category: 'Salário', description: 'Pagamento mensal', amountCents: 680000, transactionDate: `${ym}-05` },
      { id: 'tx-2', type: 'saida', category: 'Moradia', description: 'Aluguel e condomínio', amountCents: 215000, transactionDate: `${ym}-06` },
      { id: 'tx-3', type: 'saida', category: 'Alimentação', description: 'Supermercado', amountCents: 98000, transactionDate: `${ym}-09` },
      { id: 'tx-4', type: 'saida', category: 'Assinaturas', description: 'Spotify & Streaming', amountCents: 8970, transactionDate: today },
    ],
    fixedCosts: [
      { id: 'fc-1', name: 'Spotify Duo', category: 'Assinaturas', amountCents: 2790, dueDay: 10, active: true },
      { id: 'fc-2', name: 'Academia', category: 'Saúde', amountCents: 12990, dueDay: 5, active: true },
    ],
  };
}
