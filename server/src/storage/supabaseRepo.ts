import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from '../env.js';
import { createEmptyUserState, type UserStateData } from './localStore.js';

export function getUserSupabaseClient(token: string): SupabaseClient | null {
  if (!env.hasSupabase || !env.SUPABASE_URL) return null;
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function loadSupabaseUserState(
  supabase: SupabaseClient,
  userId: string,
  fallbackName: string
): Promise<UserStateData> {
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
    txRes,
    fixedRes,
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('reading_items').select('*').eq('user_id', userId).order('last_read_at', { ascending: false }),
    supabase.from('reading_notes').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    supabase.from('study_schedules').select('*').eq('user_id', userId).order('start_time'),
    supabase.from('study_sessions').select('*').eq('user_id', userId).order('session_date', { ascending: false }),
    supabase.from('study_assessments').select('*').eq('user_id', userId).order('assessment_date', { ascending: false }),
    supabase.from('workouts').select('*').eq('user_id', userId).order('workout_date', { ascending: false }),
    supabase.from('workout_exercises').select('*').eq('user_id', userId).order('sort_order'),
    supabase.from('workout_sets').select('*').eq('user_id', userId).order('set_number'),
    supabase.from('finance_transactions').select('*').eq('user_id', userId).order('transaction_date', { ascending: false }),
    supabase.from('fixed_costs').select('*').eq('user_id', userId).order('due_day'),
  ]);

  if (readingRes.error || workoutsRes.error || txRes.error) {
    return createEmptyUserState(fallbackName);
  }

  const notesByItem = new Map<string, UserStateData['readingItems'][number]['notes']>();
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

  const setsByEx = new Map<string, UserStateData['workouts'][number]['exercises'][number]['sets']>();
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

  const exByWorkout = new Map<string, UserStateData['workouts'][number]['exercises']>();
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

  return {
    preferences: {
      displayName: profileRes.data?.display_name || fallbackName,
      defaultRestSeconds: profileRes.data?.default_rest_seconds ?? 90,
      studyReminderTime: String(profileRes.data?.study_reminder_time ?? '08:00').slice(0, 5),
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
    runningLogs: [],
    weeklyActivities: [],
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

export async function syncSupabaseUserState(
  supabase: SupabaseClient,
  userId: string,
  state: UserStateData
): Promise<void> {
  await supabase.from('profiles').upsert({
    id: userId,
    display_name: state.preferences.displayName,
    default_rest_seconds: state.preferences.defaultRestSeconds,
    study_reminder_time: state.preferences.studyReminderTime,
  });

  // Limpa e regrava registros do próprio usuário (protegido por RLS auth.uid() = user_id)
  await Promise.all([
    supabase.from('reading_notes').delete().eq('user_id', userId),
    supabase.from('reading_items').delete().eq('user_id', userId),
    supabase.from('study_schedules').delete().eq('user_id', userId),
    supabase.from('study_sessions').delete().eq('user_id', userId),
    supabase.from('study_assessments').delete().eq('user_id', userId),
    supabase.from('workout_sets').delete().eq('user_id', userId),
    supabase.from('workout_exercises').delete().eq('user_id', userId),
    supabase.from('workouts').delete().eq('user_id', userId),
    supabase.from('finance_transactions').delete().eq('user_id', userId),
    supabase.from('fixed_costs').delete().eq('user_id', userId),
  ]);

  if (state.readingItems.length > 0) {
    await supabase.from('reading_items').insert(
      state.readingItems.map((r) => ({
        id: r.id,
        user_id: userId,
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

    const allNotes = state.readingItems.flatMap((r) =>
      r.notes.map((n) => ({
        id: n.id,
        user_id: userId,
        reading_item_id: r.id,
        kind: n.kind,
        content: n.content,
        remind_on: n.remindOn ?? null,
      }))
    );
    if (allNotes.length > 0) {
      await supabase.from('reading_notes').insert(allNotes);
    }
  }

  if (state.studySchedules.length > 0) {
    await supabase.from('study_schedules').insert(
      state.studySchedules.map((s) => ({
        id: s.id,
        user_id: userId,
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
        id: s.id,
        user_id: userId,
        subject: s.subject,
        session_date: s.sessionDate,
        start_time: s.startTime ?? null,
        duration_minutes: s.durationMinutes,
        completed: s.completed,
        notes: s.notes,
      }))
    );
  }

  if (state.studyAssessments.length > 0) {
    await supabase.from('study_assessments').insert(
      state.studyAssessments.map((a) => ({
        id: a.id,
        user_id: userId,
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

  if (state.workouts.length > 0) {
    await supabase.from('workouts').insert(
      state.workouts.map((w) => ({
        id: w.id,
        user_id: userId,
        title: w.title,
        workout_date: w.workoutDate,
        is_rest_day: w.isRestDay,
        completed: w.completed,
        rest_seconds: w.restSeconds,
        notes: w.notes,
      }))
    );

    const allExercises = state.workouts.flatMap((w) =>
      w.exercises.map((ex) => ({
        id: ex.id,
        user_id: userId,
        workout_id: w.id,
        name: ex.name,
        muscle_group: ex.muscleGroup,
        sort_order: ex.sortOrder,
      }))
    );
    if (allExercises.length > 0) {
      await supabase.from('workout_exercises').insert(allExercises);
    }

    const allSets = state.workouts.flatMap((w) =>
      w.exercises.flatMap((ex) =>
        ex.sets.map((st) => ({
          id: st.id,
          user_id: userId,
          exercise_id: ex.id,
          set_number: st.setNumber,
          weight_kg: st.weightKg,
          reps: st.reps,
          completed: st.completed,
          completed_at: st.completedAt ?? null,
        }))
      )
    );
    if (allSets.length > 0) {
      await supabase.from('workout_sets').insert(allSets);
    }
  }

  if (state.transactions.length > 0) {
    await supabase.from('finance_transactions').insert(
      state.transactions.map((t) => ({
        id: t.id,
        user_id: userId,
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
        id: f.id,
        user_id: userId,
        name: f.name,
        category: f.category,
        amount_cents: f.amountCents,
        due_day: f.dueDay,
        active: f.active,
      }))
    );
  }
}
