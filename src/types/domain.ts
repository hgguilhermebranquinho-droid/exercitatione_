export type TabId = 'dashboard' | 'leitura' | 'estudos' | 'treino' | 'financas';

export type ReadingKind = 'livro' | 'manga' | 'hq' | 'artigo';
export type ReadingStatus = 'lendo' | 'pausado' | 'concluido' | 'quero_ler';
export type ProgressUnit = 'capitulo' | 'pagina';

export interface ReadingNote {
  id: string;
  readingItemId: string;
  kind: 'nota' | 'lembrete';
  content: string;
  remindOn?: string | null;
  createdAt: string;
}

export interface ReadingItem {
  id: string;
  title: string;
  author: string;
  kind: ReadingKind;
  status: ReadingStatus;
  coverUrl?: string | null;
  screenshotUrl?: string | null;
  progressUnit: ProgressUnit;
  currentProgress: number;
  totalProgress?: number | null;
  sourceLink?: string | null;
  lastReadAt: string;
  notes: ReadingNote[];
}

export interface StudyScheduleItem {
  id: string;
  subject: string;
  dayOfWeek: number; // 0 = Dom .. 6 = Sáb
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  colorHex: string;
}

export interface StudySession {
  id: string;
  subject: string;
  sessionDate: string; // YYYY-MM-DD
  startTime?: string | null;
  durationMinutes: number;
  completed: boolean;
  colorHex?: string;
  notes: string;
  studyContent?: string;
  questionsSolved?: number;
  classMinutes?: number;
  classLinks?: string[];
}

export interface WeeklyScheduleActivity {
  id: string;
  title: string;
  activityDate: string; // YYYY-MM-DD
  timeSlot: string; // HH:mm
  colorHex: string;
}

export type AssessmentKind = 'simulado' | 'redacao' | 'prova';

export interface StudyAssessment {
  id: string;
  kind: AssessmentKind;
  title: string;
  assessmentDate: string; // YYYY-MM-DD
  correctCount?: number | null;
  totalQuestions?: number | null;
  score?: number | null;
  notes: string;
}

export interface WorkoutSet {
  id: string;
  setNumber: number;
  weightKg: number;
  reps: number;
  completed: boolean;
  completedAt?: string | null;
}

export interface WorkoutExercise {
  id: string;
  name: string;
  muscleGroup: string;
  sortOrder: number;
  sets: WorkoutSet[];
}

export interface Workout {
  id: string;
  title: string;
  workoutDate: string; // YYYY-MM-DD
  isRestDay: boolean;
  completed: boolean;
  restSeconds: number;
  notes: string;
  exercises: WorkoutExercise[];
}

export interface RunningLog {
  id: string;
  runDate: string; // YYYY-MM-DD
  distanceKm: number;
  durationMinutes: number;
  notes?: string;
}

export type TransactionType = 'entrada' | 'saida';

export interface FinanceTransaction {
  id: string;
  type: TransactionType;
  category: string;
  description: string;
  amountCents: number;
  transactionDate: string; // YYYY-MM-DD
}

export interface FixedCost {
  id: string;
  name: string;
  category: string;
  amountCents: number;
  dueDay: number;
  active: boolean;
}

export interface CalendarColors {
  workout: string;
  workoutRest: string;
  study: string;
  simulado: string;
  redacao: string;
  prova: string;
  financeIncome: string;
  financeExpense: string;
  calendarHighlight: string;
}

export interface UserPreferences {
  displayName: string;
  defaultRestSeconds: number;
  studyReminderTime: string;
  calendarColors?: Partial<CalendarColors>;
}

export interface AppState {
  preferences: UserPreferences;
  readingItems: ReadingItem[];
  studySchedules: StudyScheduleItem[];
  studySessions: StudySession[];
  studyAssessments: StudyAssessment[];
  workouts: Workout[];
  runningLogs: RunningLog[];
  weeklyActivities: WeeklyScheduleActivity[];
  transactions: FinanceTransaction[];
  fixedCosts: FixedCost[];
}

export interface StreakResult {
  workoutStreak: number;
  workoutLitToday: boolean;
  workoutRestToday: boolean;
  studyStreak: number;
  studyLitToday: boolean;
}

export interface AuthUser {
  id: string;
  email?: string;
  displayName: string;
}
