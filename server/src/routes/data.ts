import { Router } from 'express';
import { subject } from '@casl/ability';
import { env } from '../env.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { doubleCsrfProtection } from '../security/csrf.js';
import {
  financeTransactionSchema,
  fixedCostSchema,
  moveWorkoutSchema,
  readingItemSchema,
  sanitizePlainText,
  studyAssessmentSchema,
  studySessionSchema,
  userStateSchema,
  workoutSchema,
} from '../security/sanitize.js';
import type { LocalStore, UserStateData } from '../storage/localStore.js';
import { getUserSupabaseClient, loadSupabaseUserState, syncSupabaseUserState } from '../storage/supabaseRepo.js';

function sanitizeUserState(input: UserStateData): UserStateData {
  return {
    preferences: {
      ...input.preferences,
      displayName: sanitizePlainText(input.preferences.displayName) || 'Usuário',
    },
    readingItems: input.readingItems.map((r) => ({
      ...r,
      title: sanitizePlainText(r.title),
      author: sanitizePlainText(r.author),
      notes: r.notes.map((n) => ({ ...n, content: sanitizePlainText(n.content) })),
    })),
    studySchedules: input.studySchedules.map((s) => ({
      ...s,
      subject: sanitizePlainText(s.subject),
    })),
    studySessions: input.studySessions.map((s) => ({
      ...s,
      subject: sanitizePlainText(s.subject),
      notes: sanitizePlainText(s.notes),
    })),
    studyAssessments: input.studyAssessments.map((a) => ({
      ...a,
      title: sanitizePlainText(a.title),
      notes: sanitizePlainText(a.notes),
    })),
    workouts: input.workouts.map((w) => ({
      ...w,
      title: sanitizePlainText(w.title),
      notes: sanitizePlainText(w.notes),
      exercises: w.exercises.map((ex) => ({
        ...ex,
        name: sanitizePlainText(ex.name),
        muscleGroup: sanitizePlainText(ex.muscleGroup),
      })),
    })),
    runningLogs: (input.runningLogs ?? []).map((r) => ({
      ...r,
      notes: sanitizePlainText(r.notes ?? ''),
    })),
    weeklyActivities: (input.weeklyActivities ?? []).map((a) => ({
      ...a,
      title: sanitizePlainText(a.title),
    })),
    transactions: input.transactions.map((t) => ({
      ...t,
      category: sanitizePlainText(t.category),
      description: sanitizePlainText(t.description),
    })),
    fixedCosts: input.fixedCosts.map((f) => ({
      ...f,
      name: sanitizePlainText(f.name),
      category: sanitizePlainText(f.category),
    })),
  };
}

export function createDataRouter(store: LocalStore) {
  const router = Router();

  // Todas as rotas de dados exigem usuário autenticado + verificação de escopo
  router.use(requireAuth);

  async function readStateForUser(authReq: AuthenticatedRequest): Promise<UserStateData> {
    const userId = authReq.user!.id;
    if (env.hasSupabase) {
      const sb = getUserSupabaseClient(authReq.user!.token);
      if (sb) {
        return loadSupabaseUserState(sb, userId, authReq.user!.displayName ?? 'Usuário');
      }
    }
    return store.getUserState(userId);
  }

  async function writeStateForUser(authReq: AuthenticatedRequest, next: UserStateData): Promise<UserStateData> {
    const userId = authReq.user!.id;
    const clean = sanitizeUserState(next);
    if (env.hasSupabase) {
      const sb = getUserSupabaseClient(authReq.user!.token);
      if (sb) {
        await syncSupabaseUserState(sb, userId, clean);
        return clean;
      }
    }
    return store.setUserState(userId, clean);
  }

  router.get('/state', async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const state = await readStateForUser(authReq);
    res.json({ state });
  });

  router.put('/state', doubleCsrfProtection, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const parsed = userStateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Estado inválido.' });
      return;
    }

    const ownWorkout = subject('Workout', { user_id: authReq.user!.id });
    if (!authReq.ability.can('update', ownWorkout)) {
      res.status(403).json({ error: 'Acesso negado.' });
      return;
    }

    const saved = await writeStateForUser(authReq, parsed.data);
    res.json({ state: saved });
  });

  // --- Rotas granulares de Treino (para rotina Henvy + isolamento estrito) ---
  router.post('/workouts', doubleCsrfProtection, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const parsed = workoutSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Treino inválido.' });
      return;
    }
    const state = await readStateForUser(authReq);
    const updated = await writeStateForUser(authReq, {
      ...state,
      workouts: [parsed.data, ...state.workouts.filter((w) => w.id !== parsed.data.id)],
    });
    res.status(201).json({ workout: parsed.data, state: updated });
  });

  router.patch('/workouts/:id/move', doubleCsrfProtection, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const parsed = moveWorkoutSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data inválida.' });
      return;
    }

    const state = await readStateForUser(authReq);
    const target = state.workouts.find((w) => w.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Treino não encontrado para este usuário.', code: 'NOT_FOUND' });
      return;
    }

    const updatedWorkouts = state.workouts.map((w) =>
      w.id === req.params.id ? { ...w, workoutDate: parsed.data.targetDate } : w
    );
    const saved = await writeStateForUser(authReq, { ...state, workouts: updatedWorkouts });
    res.json({ state: saved });
  });

  router.delete('/workouts/:id', doubleCsrfProtection, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const state = await readStateForUser(authReq);
    if (!state.workouts.some((w) => w.id === req.params.id)) {
      res.status(404).json({ error: 'Treino não encontrado para este usuário.', code: 'NOT_FOUND' });
      return;
    }
    const saved = await writeStateForUser(authReq, {
      ...state,
      workouts: state.workouts.filter((w) => w.id !== req.params.id),
    });
    res.json({ state: saved });
  });

  router.delete('/workouts/:id/exercises/:exId', doubleCsrfProtection, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const state = await readStateForUser(authReq);
    const target = state.workouts.find((w) => w.id === req.params.id);
    if (!target || !target.exercises.some((ex) => ex.id === req.params.exId)) {
      res.status(404).json({ error: 'Exercício não encontrado para este usuário.', code: 'NOT_FOUND' });
      return;
    }
    const saved = await writeStateForUser(authReq, {
      ...state,
      workouts: state.workouts.map((w) =>
        w.id === req.params.id
          ? { ...w, exercises: w.exercises.filter((ex) => ex.id !== req.params.exId) }
          : w
      ),
    });
    res.json({ state: saved });
  });

  // --- Rotas granulares de Estudos (Sessões + Simulados / Redações / Provas) ---
  router.post('/study/sessions', doubleCsrfProtection, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const parsed = studySessionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Sessão inválida.' });
      return;
    }
    const state = await readStateForUser(authReq);
    const saved = await writeStateForUser(authReq, {
      ...state,
      studySessions: [parsed.data, ...state.studySessions.filter((s) => s.id !== parsed.data.id)],
    });
    res.status(201).json({ state: saved });
  });

  router.post('/study/assessments', doubleCsrfProtection, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const parsed = studyAssessmentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Marcador inválido.' });
      return;
    }
    const state = await readStateForUser(authReq);
    const saved = await writeStateForUser(authReq, {
      ...state,
      studyAssessments: [parsed.data, ...state.studyAssessments.filter((a) => a.id !== parsed.data.id)],
    });
    res.status(201).json({ assessment: parsed.data, state: saved });
  });

  router.delete('/study/assessments/:id', doubleCsrfProtection, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const state = await readStateForUser(authReq);
    if (!state.studyAssessments.some((a) => a.id === req.params.id)) {
      res.status(404).json({ error: 'Marcador não encontrado para este usuário.', code: 'NOT_FOUND' });
      return;
    }
    const saved = await writeStateForUser(authReq, {
      ...state,
      studyAssessments: state.studyAssessments.filter((a) => a.id !== req.params.id),
    });
    res.json({ state: saved });
  });

  // --- Rotas granulares de Leitura e Finanças ---
  router.post('/reading', doubleCsrfProtection, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const parsed = readingItemSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Obra inválida.' });
      return;
    }
    const state = await readStateForUser(authReq);
    const saved = await writeStateForUser(authReq, {
      ...state,
      readingItems: [parsed.data, ...state.readingItems.filter((r) => r.id !== parsed.data.id)],
    });
    res.status(201).json({ state: saved });
  });

  router.post('/finance/transactions', doubleCsrfProtection, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const parsed = financeTransactionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Lançamento inválido.' });
      return;
    }
    const state = await readStateForUser(authReq);
    const saved = await writeStateForUser(authReq, {
      ...state,
      transactions: [parsed.data, ...state.transactions.filter((t) => t.id !== parsed.data.id)],
    });
    res.status(201).json({ state: saved });
  });

  router.delete('/finance/transactions/:id', doubleCsrfProtection, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const state = await readStateForUser(authReq);
    if (!state.transactions.some((t) => t.id === req.params.id)) {
      res.status(404).json({ error: 'Lançamento não encontrado para este usuário.', code: 'NOT_FOUND' });
      return;
    }
    const saved = await writeStateForUser(authReq, {
      ...state,
      transactions: state.transactions.filter((t) => t.id !== req.params.id),
    });
    res.json({ state: saved });
  });

  router.post('/finance/fixed-costs', doubleCsrfProtection, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const parsed = fixedCostSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Custo fixo inválido.' });
      return;
    }
    const state = await readStateForUser(authReq);
    const saved = await writeStateForUser(authReq, {
      ...state,
      fixedCosts: [...state.fixedCosts.filter((f) => f.id !== parsed.data.id), parsed.data],
    });
    res.status(201).json({ state: saved });
  });

  return router;
}
