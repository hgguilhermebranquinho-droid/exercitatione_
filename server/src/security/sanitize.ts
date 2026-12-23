import DOMPurify from 'isomorphic-dompurify';
import { z } from 'zod';

export function sanitizeHtml(input: string): string {
  return DOMPurify.sanitize(input, {
    ALLOWED_TAGS: ['b', 'i', 'em', 'strong', 'br', 'p', 'ul', 'ol', 'li'],
    ALLOWED_ATTR: [],
  });
}

export function sanitizePlainText(input: string): string {
  return DOMPurify.sanitize(input, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] }).trim();
}

export const authPayloadSchema = z.object({
  email: z.string().trim().toLowerCase().email('E-mail inválido.').max(254),
  password: z.string().min(8, 'Senha deve ter ao menos 8 caracteres.').max(128),
  displayName: z.string().trim().min(2).max(80).optional(),
  altcha: z.string().min(1, 'Verificação anti-bot obrigatória.'),
});

export const mediaProxyQuerySchema = z.object({
  url: z.string().url('URL de imagem inválida.').max(2048),
});

export const pushSubscribeSchema = z.object({
  endpoint: z.string().url().max(2048),
  keys: z.object({
    p256dh: z.string().min(10).max(256),
    auth: z.string().min(6).max(128),
  }),
});

export const pinUpdateSchema = z.object({
  pin: z.string().regex(/^\d{4,8}$/, 'PIN deve conter entre 4 e 8 dígitos numéricos.'),
});

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const readingNoteSchema = z.object({
  id: z.string().min(1).max(100),
  readingItemId: z.string().min(1).max(100),
  kind: z.enum(['nota', 'lembrete']),
  content: z.string().min(1).max(2000),
  remindOn: z.string().regex(isoDateRegex).nullable().optional(),
  createdAt: z.string().min(1).max(40),
});

export const readingItemSchema = z.object({
  id: z.string().min(1).max(100),
  title: z.string().min(1).max(200),
  author: z.string().max(120).default(''),
  kind: z.enum(['livro', 'manga', 'hq', 'artigo']),
  status: z.enum(['lendo', 'pausado', 'concluido', 'quero_ler']),
  coverUrl: z.string().max(1_500_000).nullable().optional(),
  screenshotUrl: z.string().max(1_500_000).nullable().optional(),
  progressUnit: z.enum(['capitulo', 'pagina']),
  currentProgress: z.number().min(0),
  totalProgress: z.number().min(0).nullable().optional(),
  sourceLink: z.string().max(2048).nullable().optional(),
  lastReadAt: z.string().min(1).max(60),
  notes: z.array(readingNoteSchema).default([]),
});

export const studyScheduleSchema = z.object({
  id: z.string().min(1).max(100),
  subject: z.string().min(1).max(120),
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: z.string().regex(/^\d{2}:\d{2}/),
  endTime: z.string().regex(/^\d{2}:\d{2}/),
  colorHex: z.string().max(20).default('#0D9488'),
});

export const studySessionSchema = z.object({
  id: z.string().min(1).max(100),
  subject: z.string().min(1).max(120),
  sessionDate: z.string().regex(isoDateRegex),
  startTime: z.string().max(10).nullable().optional(),
  durationMinutes: z.number().int().min(1).max(720),
  completed: z.boolean(),
  colorHex: z.string().max(20).optional(),
  notes: z.string().max(2000).default(''),
  studyContent: z.string().max(2000).optional(),
  questionsSolved: z.number().int().min(0).max(10000).optional(),
  classMinutes: z.number().int().min(0).max(1440).optional(),
  classLinks: z.array(z.string().max(2048)).max(50).optional(),
});

export const weeklyActivitySchema = z.object({
  id: z.string().min(1).max(100),
  title: z.string().min(1).max(120),
  activityDate: z.string().regex(isoDateRegex),
  timeSlot: z.string().regex(/^\d{2}:\d{2}$/),
  colorHex: z.string().max(20),
});

export const runningLogSchema = z.object({
  id: z.string().min(1).max(100),
  runDate: z.string().regex(isoDateRegex),
  distanceKm: z.number().positive().max(500),
  durationMinutes: z.number().positive().max(1440),
  notes: z.string().max(500).optional().default(''),
});

export const studyAssessmentSchema = z.object({
  id: z.string().min(1).max(100),
  kind: z.enum(['simulado', 'redacao', 'prova']),
  title: z.string().min(1).max(160),
  assessmentDate: z.string().regex(isoDateRegex),
  correctCount: z.number().int().min(0).max(1000).nullable().optional(),
  totalQuestions: z.number().int().min(1).max(1000).nullable().optional(),
  score: z.number().min(0).max(10000).nullable().optional(),
  notes: z.string().max(1000).default(''),
});

export const workoutSetSchema = z.object({
  id: z.string().min(1).max(100),
  setNumber: z.number().int().min(1),
  weightKg: z.number().min(0).max(2000),
  reps: z.number().int().min(0).max(500),
  completed: z.boolean(),
  completedAt: z.string().nullable().optional(),
});

export const workoutExerciseSchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().min(1).max(120),
  muscleGroup: z.string().max(80).default('Geral'),
  sortOrder: z.number().int().min(0),
  sets: z.array(workoutSetSchema).default([]),
});

export const workoutSchema = z.object({
  id: z.string().min(1).max(100),
  title: z.string().min(1).max(120),
  workoutDate: z.string().regex(isoDateRegex),
  isRestDay: z.boolean(),
  completed: z.boolean(),
  restSeconds: z.number().int().min(10).max(600),
  notes: z.string().max(1000).default(''),
  exercises: z.array(workoutExerciseSchema).default([]),
});

export const moveWorkoutSchema = z.object({
  targetDate: z.string().regex(isoDateRegex, 'Data de destino inválida (YYYY-MM-DD).'),
});

export const financeTransactionSchema = z.object({
  id: z.string().min(1).max(100),
  type: z.enum(['entrada', 'saida']),
  category: z.string().min(1).max(80),
  description: z.string().min(1).max(200),
  amountCents: z.number().int().positive(),
  transactionDate: z.string().regex(isoDateRegex),
});

export const fixedCostSchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().min(1).max(120),
  category: z.string().min(1).max(80),
  amountCents: z.number().int().positive(),
  dueDay: z.number().int().min(1).max(31),
  active: z.boolean(),
});

export const userStateSchema = z.object({
  preferences: z.object({
    displayName: z.string().min(1).max(80),
    defaultRestSeconds: z.number().int().min(10).max(600),
    studyReminderTime: z.string().max(10),
    calendarColors: z
      .record(z.string().max(40), z.string().regex(/^#[0-9a-fA-F]{6}$/))
      .optional(),
  }),
  readingItems: z.array(readingItemSchema).max(500),
  studySchedules: z.array(studyScheduleSchema).max(200),
  studySessions: z.array(studySessionSchema).max(2000),
  studyAssessments: z.array(studyAssessmentSchema).max(1000).default([]),
  workouts: z.array(workoutSchema).max(2000),
  runningLogs: z.array(runningLogSchema).max(2000).default([]),
  weeklyActivities: z.array(weeklyActivitySchema).max(2000).default([]),
  transactions: z.array(financeTransactionSchema).max(5000),
  fixedCosts: z.array(fixedCostSchema).max(200),
});
