import type { AppState, AuthUser } from '../types/domain';
import { buildEmptyState } from './demoData';
import { secureApiFetch, setClientAuthToken } from './security';
import { hasBackendApi, supabase } from './supabase';

export async function fetchAuthenticatedUser(): Promise<AuthUser | null> {
  if (hasBackendApi) {
    try {
      const res = await secureApiFetch('/api/auth/me');
      if (res.ok) {
        const data = (await res.json()) as { user?: AuthUser };
        if (data.user) return data.user;
      }
    } catch {
      // Fallback para sessão Supabase direta
    }
  }

  if (supabase) {
    const { data } = await supabase.auth.getSession();
    if (data.session?.user) {
      setClientAuthToken(data.session.access_token);
      return {
        id: data.session.user.id,
        email: data.session.user.email,
        displayName:
          (data.session.user.user_metadata?.display_name as string | undefined) || 'Usuário',
      };
    }
  }

  return null;
}

async function fetchDirectSupabaseState(displayName: string): Promise<AppState> {
  const empty = buildEmptyState(displayName);
  if (!supabase) return empty;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return empty;

  const [
    profileRes,
    readingRes,
    notesRes,
    schedulesRes,
    sessionsRes,
    assessmentsRes,
    workoutsRes,
    exercisesRes,
    setsRes,
    runningRes,
    txRes,
    fixedRes,
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase.from('reading_items').select('*').eq('user_id', user.id).order('last_read_at', { ascending: false }),
    supabase.from('reading_notes').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
    supabase.from('study_schedules').select('*').eq('user_id', user.id).order('start_time'),
    supabase.from('study_sessions').select('*').eq('user_id', user.id).order('session_date', { ascending: false }),
    supabase.from('study_assessments').select('*').eq('user_id', user.id).order('assessment_date', { ascending: false }),
    supabase.from('workouts').select('*').eq('user_id', user.id).order('workout_date', { ascending: false }),
    supabase.from('workout_exercises').select('*').eq('user_id', user.id).order('sort_order'),
    supabase.from('workout_sets').select('*').eq('user_id', user.id).order('set_number'),
    supabase.from('running_logs').select('*').eq('user_id', user.id).order('run_date', { ascending: false }),
    supabase.from('finance_transactions').select('*').eq('user_id', user.id).order('transaction_date', { ascending: false }),
    supabase.from('fixed_costs').select('*').eq('user_id', user.id).order('due_day'),
  ]);

  const notesByItem = new Map<string, AppState['readingItems'][number]['notes']>();
  for (const n of notesRes.data ?? []) {
    const arr = notesByItem.get(n.reading_item_id) ?? [];
    arr.push({
      id: n.id,
      readingItemId: n.reading_item_id,
      kind: n.kind,
      content: n.content,
      remindOn: n.remind_on,
      createdAt: n.created_at,
    });
    notesByItem.set(n.reading_item_id, arr);
  }

  const setsByEx = new Map<string, AppState['workouts'][number]['exercises'][number]['sets']>();
  for (const s of setsRes.data ?? []) {
    const arr = setsByEx.get(s.exercise_id) ?? [];
    arr.push({
      id: s.id,
      setNumber: s.set_number,
      weightKg: Number(s.weight_kg),
      reps: s.reps,
      completed: s.completed,
      completedAt: s.completed_at,
    });
    setsByEx.set(s.exercise_id, arr);
  }

  const exByWorkout = new Map<string, AppState['workouts'][number]['exercises']>();
  for (const ex of exercisesRes.data ?? []) {
    const arr = exByWorkout.get(ex.workout_id) ?? [];
    arr.push({
      id: ex.id,
      name: ex.name,
      muscleGroup: ex.muscle_group,
      sortOrder: ex.sort_order,
      sets: setsByEx.get(ex.id) ?? [],
    });
    exByWorkout.set(ex.workout_id, arr);
  }

  const cachedExtrasRaw = localStorage.getItem(`exercitatione_extras_${user.id}`);
  const cachedExtras = cachedExtrasRaw
    ? (JSON.parse(cachedExtrasRaw) as {
        weeklyActivities?: AppState['weeklyActivities'];
        calendarColors?: AppState['preferences']['calendarColors'];
      })
    : {};

  return {
    preferences: {
      displayName: profileRes.data?.display_name || displayName,
      defaultRestSeconds: profileRes.data?.default_rest_seconds ?? 90,
      studyReminderTime: String(profileRes.data?.study_reminder_time ?? '08:00').slice(0, 5),
      calendarColors: cachedExtras.calendarColors ?? empty.preferences.calendarColors,
    },
    readingItems: (readingRes.data ?? []).map((r) => ({
      id: r.id,
      title: r.title,
      author: r.author,
      kind: r.kind,
      status: r.status,
      coverUrl: r.cover_url,
      screenshotUrl: r.screenshot_url,
      progressUnit: r.progress_unit,
      currentProgress: Number(r.current_progress),
      totalProgress: r.total_progress === null ? null : Number(r.total_progress),
      sourceLink: r.source_link,
      lastReadAt: r.last_read_at,
      notes: notesByItem.get(r.id) ?? [],
    })),
    studySchedules: (schedulesRes.data ?? []).map((s) => ({
      id: s.id,
      subject: s.subject,
      dayOfWeek: s.day_of_week,
      startTime: String(s.start_time).slice(0, 5),
      endTime: String(s.end_time).slice(0, 5),
      colorHex: s.color_hex,
    })),
    studySessions: (sessionsRes.data ?? []).map((s) => ({
      id: s.id,
      subject: s.subject,
      sessionDate: s.session_date,
      startTime: s.start_time ? String(s.start_time).slice(0, 5) : null,
      durationMinutes: s.duration_minutes,
      completed: s.completed,
      colorHex: s.color_hex ?? undefined,
      notes: s.notes,
    })),
    studyAssessments: (assessmentsRes.data ?? []).map((a) => ({
      id: a.id,
      kind: a.kind,
      title: a.title,
      assessmentDate: a.assessment_date,
      correctCount: a.correct_count,
      totalQuestions: a.total_questions,
      score: a.score === null ? null : Number(a.score),
      notes: a.notes,
    })),
    workouts: (workoutsRes.data ?? []).map((w) => ({
      id: w.id,
      title: w.title,
      workoutDate: w.workout_date,
      isRestDay: w.is_rest_day,
      completed: w.completed,
      restSeconds: w.rest_seconds,
      notes: w.notes,
      exercises: exByWorkout.get(w.id) ?? [],
    })),
    runningLogs: (runningRes.data ?? []).map((r) => ({
      id: r.id,
      runDate: r.run_date,
      distanceKm: Number(r.distance_km),
      durationMinutes: Number(r.duration_minutes),
      notes: r.notes ?? '',
    })),
    weeklyActivities: cachedExtras.weeklyActivities ?? [],
    transactions: (txRes.data ?? []).map((t) => ({
      id: t.id,
      type: t.type,
      category: t.category,
      description: t.description,
      amountCents: Number(t.amount_cents),
      transactionDate: t.transaction_date,
    })),
    fixedCosts: (fixedRes.data ?? []).map((f) => ({
      id: f.id,
      name: f.name,
      category: f.category,
      amountCents: Number(f.amount_cents),
      dueDay: f.due_day,
      active: f.active,
    })),
  };
}

async function saveDirectSupabaseState(state: AppState): Promise<AppState | null> {
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  localStorage.setItem(
    `exercitatione_extras_${user.id}`,
    JSON.stringify({
      weeklyActivities: state.weeklyActivities,
      calendarColors: state.preferences.calendarColors,
    })
  );

  await supabase.from('profiles').upsert({
    id: user.id,
    display_name: state.preferences.displayName,
    default_rest_seconds: state.preferences.defaultRestSeconds,
    study_reminder_time: state.preferences.studyReminderTime,
  });

  await Promise.all([
    supabase.from('reading_notes').delete().eq('user_id', user.id),
    supabase.from('reading_items').delete().eq('user_id', user.id),
    supabase.from('study_schedules').delete().eq('user_id', user.id),
    supabase.from('study_sessions').delete().eq('user_id', user.id),
    supabase.from('study_assessments').delete().eq('user_id', user.id),
    supabase.from('workout_sets').delete().eq('user_id', user.id),
    supabase.from('workout_exercises').delete().eq('user_id', user.id),
    supabase.from('workouts').delete().eq('user_id', user.id),
    supabase.from('running_logs').delete().eq('user_id', user.id),
    supabase.from('finance_transactions').delete().eq('user_id', user.id),
    supabase.from('fixed_costs').delete().eq('user_id', user.id),
  ]);

  if (state.readingItems.length > 0) {
    await supabase.from('reading_items').insert(
      state.readingItems.map((r) => ({
        user_id: user.id,
        title: r.title,
        author: r.author,
        kind: r.kind,
        status: r.status,
        cover_url: r.coverUrl ?? null,
        screenshot_url: r.screenshotUrl ?? null,
        progress_unit: r.progressUnit,
        current_progress: r.currentProgress,
        total_progress: r.totalProgress ?? null,
        source_link: r.sourceLink ?? null,
        last_read_at: r.lastReadAt,
      }))
    );
  }

  if (state.studySchedules.length > 0) {
    await supabase.from('study_schedules').insert(
      state.studySchedules.map((s) => ({
        user_id: user.id,
        subject: s.subject,
        day_of_week: s.dayOfWeek,
        start_time: s.startTime,
        end_time: s.endTime,
        color_hex: s.colorHex,
      }))
    );
  }

  if (state.studySessions.length > 0) {
    await supabase.from('study_sessions').insert(
      state.studySessions.map((s) => ({
        user_id: user.id,
        subject: s.subject,
        session_date: s.sessionDate,
        start_time: s.startTime ?? null,
        duration_minutes: s.durationMinutes,
        completed: s.completed,
        color_hex: s.colorHex ?? null,
        notes: s.notes,
      }))
    );
  }

  if (state.studyAssessments.length > 0) {
    await supabase.from('study_assessments').insert(
      state.studyAssessments.map((a) => ({
        user_id: user.id,
        kind: a.kind,
        title: a.title,
        assessment_date: a.assessmentDate,
        correct_count: a.correctCount ?? null,
        total_questions: a.totalQuestions ?? null,
        score: a.score ?? null,
        notes: a.notes,
      }))
    );
  }

  if (state.runningLogs.length > 0) {
    await supabase.from('running_logs').insert(
      state.runningLogs.map((r) => ({
        user_id: user.id,
        run_date: r.runDate,
        distance_km: r.distanceKm,
        duration_minutes: r.durationMinutes,
        notes: r.notes ?? '',
      }))
    );
  }

  if (state.transactions.length > 0) {
    await supabase.from('finance_transactions').insert(
      state.transactions.map((t) => ({
        user_id: user.id,
        type: t.type,
        category: t.category,
        description: t.description,
        amount_cents: t.amountCents,
        transaction_date: t.transactionDate,
      }))
    );
  }

  if (state.fixedCosts.length > 0) {
    await supabase.from('fixed_costs').insert(
      state.fixedCosts.map((f) => ({
        user_id: user.id,
        name: f.name,
        category: f.category,
        amount_cents: f.amountCents,
        due_day: f.dueDay,
        active: f.active,
      }))
    );
  }

  return state;
}

export async function fetchUserState(displayName = 'Usuário'): Promise<AppState> {
  if (!hasBackendApi && supabase) {
    return fetchDirectSupabaseState(displayName);
  }

  const res = await secureApiFetch('/api/data/state');
  if (!res.ok) {
    if (supabase) return fetchDirectSupabaseState(displayName);
    throw new Error('Não foi possível carregar os dados da sua conta.');
  }
  const data = (await res.json()) as { state?: Partial<AppState> };
  const empty = buildEmptyState(displayName);
  if (!data.state) return empty;
  return {
    ...empty,
    ...data.state,
    preferences: { ...empty.preferences, ...(data.state.preferences ?? {}) },
    readingItems: data.state.readingItems ?? [],
    studySchedules: data.state.studySchedules ?? [],
    studySessions: data.state.studySessions ?? [],
    studyAssessments: data.state.studyAssessments ?? [],
    workouts: data.state.workouts ?? [],
    runningLogs: data.state.runningLogs ?? [],
    weeklyActivities: data.state.weeklyActivities ?? [],
    transactions: data.state.transactions ?? [],
    fixedCosts: data.state.fixedCosts ?? [],
  };
}

export async function saveUserState(state: AppState): Promise<AppState | null> {
  if (!hasBackendApi && supabase) {
    return saveDirectSupabaseState(state);
  }

  try {
    const res = await secureApiFetch('/api/data/state', {
      method: 'PUT',
      body: JSON.stringify(state),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { state?: AppState };
    return data.state ?? state;
  } catch {
    return null;
  }
}

export async function logoutSession(): Promise<void> {
  if (hasBackendApi) {
    try {
      await secureApiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignora falha de rede ao limpar cookies
    }
  }
  if (supabase) {
    await supabase.auth.signOut();
  }
  setClientAuthToken(null);
}

export async function uploadMediaToSupabase(userId: string, file: File): Promise<string | null> {
  if (!supabase) return null;
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `${userId}/${Date.now()}-${safeName}`;
  const { error } = await supabase.storage.from('media').upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) return null;
  const { data } = await supabase.storage.from('media').createSignedUrl(path, 60 * 60 * 24 * 7);
  return data?.signedUrl ?? null;
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Falha ao ler arquivo de imagem.'));
    reader.readAsDataURL(file);
  });
}

export function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}
