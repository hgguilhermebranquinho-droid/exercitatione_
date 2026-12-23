import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRightLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Footprints,
  GripVertical,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CalendarColors, RunningLog, StreakResult, Workout, WorkoutExercise } from '../types/domain';
import { resolveCalendarColors } from '../lib/demoData';
import { sanitizeText } from '../lib/security';
import { addDays, toIsoDate } from '../lib/streaks';
import {
  CartoonWorkoutBear,
  CartoonWorkoutFlame,
  TAB_HERO_META,
} from '../components/CartoonArt';
import { DomainCalendar, type CalendarBadge, type CalendarHoverItem } from '../components/DomainCalendar';
import { Button } from '../components/ui/Button';

interface WorkoutViewProps {
  workouts: Workout[];
  runningLogs: RunningLog[];
  defaultRestSeconds: number;
  streaks: StreakResult;
  calendarColors?: Partial<CalendarColors>;
  onChangeCalendarColor: (key: keyof CalendarColors, hex: string) => void;
  onChangeWorkouts: (workouts: Workout[]) => void;
  onChangeRunningLogs: (logs: RunningLog[]) => void;
  onChangeDefaultRest: (seconds: number) => void;
}

function getWeekStartMonday(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay(); // 0=Dom..6=Sab
  const diff = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diff);
  return toIsoDate(dt);
}

export function WorkoutView({
  workouts,
  runningLogs,
  defaultRestSeconds,
  streaks,
  calendarColors,
  onChangeCalendarColor,
  onChangeWorkouts,
  onChangeRunningLogs,
  onChangeDefaultRest,
}: WorkoutViewProps) {
  const todayIso = toIsoDate();
  const colors = resolveCalendarColors(calendarColors);
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [weekAnchor, setWeekAnchor] = useState(() => getWeekStartMonday(todayIso));

  const workoutLegend = [
    { key: 'workout', label: 'Treino', colorKey: 'workout', colorHex: colors.workout, shape: 'circle' as const },
    { key: 'rest', label: 'Descanso', colorKey: 'workoutRest', colorHex: colors.workoutRest, shape: 'square' as const },
  ];

  const handleSelectCalendarDate = (iso: string) => {
    setSelectedDate(iso);
    setWeekAnchor(getWeekStartMonday(iso));
  };

  // Drag & drop state
  const [draggedWorkoutId, setDraggedWorkoutId] = useState<string | null>(null);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);

  // Cronômetro de descanso automático
  const [timerLeft, setTimerLeft] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  // Form rápido de treino/exercício
  const [newExName, setNewExName] = useState('');
  const [newExGroup, setNewExGroup] = useState('Peito');
  const [newWorkoutTitle, setNewWorkoutTitle] = useState('');

  // Registro de corrida (distância km + tempo minutos)
  const [runDistance, setRunDistance] = useState('');
  const [runMinutes, setRunMinutes] = useState('');
  const [runDate, setRunDate] = useState(todayIso);

  useEffect(() => {
    if (!timerRunning) return;
    if (timerLeft <= 0) {
      setTimerRunning(false);
      if ('vibrate' in navigator) navigator.vibrate?.([150, 80, 150]);
      return;
    }
    const id = window.setTimeout(() => setTimerLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [timerRunning, timerLeft]);

  const weekDates = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekAnchor, i)),
    [weekAnchor]
  );

  const activeWorkout = workouts.find((w) => w.workoutDate === selectedDate);

  const ensureWorkout = (dateIso: string, title = 'Treino do Dia', isRestDay = false): Workout => {
    const existing = workouts.find((w) => w.workoutDate === dateIso);
    if (existing) return existing;
    const created: Workout = {
      id: `wk-${Date.now()}`,
      title: isRestDay ? 'Dia de Descanso' : sanitizeText(title) || 'Treino do Dia',
      workoutDate: dateIso,
      isRestDay,
      completed: false,
      restSeconds: defaultRestSeconds,
      notes: '',
      exercises: [],
    };
    onChangeWorkouts([created, ...workouts]);
    return created;
  };

  // Move treino de um dia para outro (usado tanto pelo Drag & Drop quanto pelo seletor acessível)
  const moveWorkoutToDay = (workoutId: string, targetDate: string) => {
    const moving = workouts.find((w) => w.id === workoutId);
    if (!moving || moving.workoutDate === targetDate) return;

    const existingOnTarget = workouts.find((w) => w.workoutDate === targetDate && w.id !== workoutId);
    const next = workouts
      .filter((w) => w.id !== existingOnTarget?.id)
      .map((w) => (w.id === workoutId ? { ...w, workoutDate: targetDate } : w));

    onChangeWorkouts(next);
    setSelectedDate(targetDate);
  };

  const deleteWorkout = (workoutId: string) => {
    onChangeWorkouts(workouts.filter((w) => w.id !== workoutId));
  };

  const deleteExercise = (workoutId: string, exerciseId: string) => {
    onChangeWorkouts(
      workouts.map((w) =>
        w.id === workoutId
          ? { ...w, exercises: w.exercises.filter((ex) => ex.id !== exerciseId) }
          : w
      )
    );
  };

  const toggleRestDay = (dateIso = selectedDate) => {
    const existing = workouts.find((w) => w.workoutDate === dateIso);
    if (!existing) {
      ensureWorkout(dateIso, 'Dia de Descanso', true);
      return;
    }
    onChangeWorkouts(
      workouts.map((w) =>
        w.id === existing.id
          ? {
              ...w,
              isRestDay: !w.isRestDay,
              title: !w.isRestDay ? 'Dia de Descanso' : 'Treino do Dia',
            }
          : w
      )
    );
  };

  const toggleSet = (exerciseId: string, setId: string) => {
    if (!activeWorkout) return;
    let turnedOn = false;
    const updatedExercises = activeWorkout.exercises.map((ex) => {
      if (ex.id !== exerciseId) return ex;
      return {
        ...ex,
        sets: ex.sets.map((st) => {
          if (st.id !== setId) return st;
          turnedOn = !st.completed;
          return {
            ...st,
            completed: !st.completed,
            completedAt: !st.completed ? new Date().toISOString() : null,
          };
        }),
      };
    });
    const allSets = updatedExercises.flatMap((e) => e.sets);
    const allDone = allSets.length > 0 && allSets.every((s) => s.completed);

    onChangeWorkouts(
      workouts.map((w) =>
        w.id === activeWorkout.id
          ? { ...w, exercises: updatedExercises, completed: allDone || w.completed }
          : w
      )
    );

    if (turnedOn) {
      setTimerLeft(defaultRestSeconds);
      setTimerRunning(true);
    }
  };

  const updateSetField = (
    exerciseId: string,
    setId: string,
    field: 'weightKg' | 'reps',
    value: number
  ) => {
    if (!activeWorkout) return;
    onChangeWorkouts(
      workouts.map((w) =>
        w.id !== activeWorkout.id
          ? w
          : {
              ...w,
              exercises: w.exercises.map((ex) =>
                ex.id !== exerciseId
                  ? ex
                  : {
                      ...ex,
                      sets: ex.sets.map((st) =>
                        st.id === setId ? { ...st, [field]: Math.max(0, value) } : st
                      ),
                    }
              ),
            }
      )
    );
  };

  const addSet = (exerciseId: string) => {
    if (!activeWorkout) return;
    onChangeWorkouts(
      workouts.map((w) =>
        w.id !== activeWorkout.id
          ? w
          : {
              ...w,
              exercises: w.exercises.map((ex) => {
                if (ex.id !== exerciseId) return ex;
                const last = ex.sets[ex.sets.length - 1];
                return {
                  ...ex,
                  sets: [
                    ...ex.sets,
                    {
                      id: `st-${Date.now()}`,
                      setNumber: ex.sets.length + 1,
                      weightKg: last?.weightKg ?? 20,
                      reps: last?.reps ?? 10,
                      completed: false,
                    },
                  ],
                };
              }),
            }
      )
    );
  };

  const handleAddExercise = (e: FormEvent) => {
    e.preventDefault();
    const clean = sanitizeText(newExName);
    if (!clean) return;
    const base = ensureWorkout(selectedDate, newWorkoutTitle || 'Treino do Dia', false);
    const ex: WorkoutExercise = {
      id: `ex-${Date.now()}`,
      name: clean,
      muscleGroup: sanitizeText(newExGroup) || 'Geral',
      sortOrder: base.exercises.length,
      sets: [{ id: `st-${Date.now()}`, setNumber: 1, weightKg: 20, reps: 10, completed: false }],
    };
    const exists = workouts.some((w) => w.id === base.id);
    if (exists) {
      onChangeWorkouts(
        workouts.map((w) =>
          w.id === base.id ? { ...w, isRestDay: false, exercises: [...w.exercises, ex] } : w
        )
      );
    } else {
      onChangeWorkouts([{ ...base, exercises: [ex] }, ...workouts]);
    }
    setNewExName('');
  };

  const markWorkoutDone = () => {
    const base = ensureWorkout(selectedDate, newWorkoutTitle || 'Treino do Dia', false);
    onChangeWorkouts(workouts.map((w) => (w.id === base.id ? { ...w, completed: !w.completed } : w)));
  };

  const progression = useMemo(() => {
    const counts = new Map<string, number>();
    workouts.forEach((w) =>
      w.exercises.forEach((ex) => counts.set(ex.name, (counts.get(ex.name) ?? 0) + 1))
    );
    const topEx = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Supino Reto Barra';
    const points = workouts
      .filter((w) => w.exercises.some((ex) => ex.name === topEx))
      .sort((a, b) => a.workoutDate.localeCompare(b.workoutDate))
      .map((w) => {
        const ex = w.exercises.find((e) => e.name === topEx)!;
        const maxKg = Math.max(0, ...ex.sets.map((s) => s.weightKg));
        return {
          data: new Date(`${w.workoutDate}T12:00:00`).toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
          }),
          carga: maxKg,
        };
      });
    return { exercise: topEx, points };
  }, [workouts]);

  const getDayFillColors = (iso: string): string[] => {
    const fills: string[] = [];
    const w = workouts.find((x) => x.workoutDate === iso);
    if (w) fills.push(w.isRestDay ? colors.workoutRest : colors.workout);
    if (runningLogs.some((r) => r.runDate === iso)) {
      fills.push('#38BDF8');
    }
    return fills;
  };

  const getBadgesForDate = (): CalendarBadge[] => [];

  const getDayHoverItems = (iso: string): CalendarHoverItem[] => {
    const items: CalendarHoverItem[] = [];
    const w = workouts.find((x) => x.workoutDate === iso);
    if (w) {
      items.push({
        label: w.isRestDay ? 'Dia de descanso' : w.title,
        colorHex: w.isRestDay ? colors.workoutRest : colors.workout,
      });
    }
    runningLogs
      .filter((r) => r.runDate === iso)
      .forEach((r) =>
        items.push({
          label: `Corrida: ${r.distanceKm} km (${r.durationMinutes} min)`,
          colorHex: '#38BDF8',
        })
      );
    return items;
  };

  const handleAddRun = (e: FormEvent) => {
    e.preventDefault();
    const dist = Number(runDistance.replace(',', '.'));
    const mins = Number(runMinutes.replace(',', '.'));
    if (!Number.isFinite(dist) || dist <= 0 || !Number.isFinite(mins) || mins <= 0) return;

    onChangeRunningLogs([
      {
        id: `run-${Date.now()}`,
        runDate,
        distanceKm: Number(dist.toFixed(2)),
        durationMinutes: Number(mins.toFixed(1)),
      },
      ...runningLogs,
    ]);
    setRunDistance('');
    setRunMinutes('');
  };

  const runSummary = useMemo(() => {
    const totalKm = runningLogs.reduce((acc, r) => acc + r.distanceKm, 0);
    const totalMin = runningLogs.reduce((acc, r) => acc + r.durationMinutes, 0);
    const avgPace = totalKm > 0 ? totalMin / totalKm : 0;
    return { totalKm, totalMin, avgPace };
  }, [runningLogs]);

  const sortedRuns = useMemo(
    () => [...runningLogs].sort((a, b) => b.runDate.localeCompare(a.runDate)),
    [runningLogs]
  );

  const mm = String(Math.floor(timerLeft / 60)).padStart(2, '0');
  const ss = String(timerLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-6">
      <header
        className={`editorial-card ${TAB_HERO_META.treino.bgClass} p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4`}
      >
        <div className="flex items-center gap-4">
          <CartoonWorkoutBear className="h-20 w-20 shrink-0" />
          <div>
            <span className={`inline-block rounded-full border border-[var(--cartoon-border)] px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider ${TAB_HERO_META.treino.badgeClass}`}>
              Aba 3 · {TAB_HERO_META.treino.title}
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight mt-1">
              Treino &amp; Progressão
            </h1>
            <p className="text-xs sm:text-sm font-semibold text-[var(--ink-muted)] mt-0.5">
              {TAB_HERO_META.treino.subtitle}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="cartoon-pill flex items-center gap-2 rounded-full bg-[var(--workout-soft)] px-3.5 py-1.5 text-sm text-[var(--workout-ink)]">
            <CartoonWorkoutFlame lit={streaks.workoutLitToday || streaks.workoutStreak > 0} className="h-5 w-5" />
            <span className="font-mono-tabular font-bold">{streaks.workoutStreak} dia(s)</span>
          </div>
          <label className="flex items-center gap-2 rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--surface)] px-3 h-11 text-xs font-bold text-[var(--ink-muted)] focus-within:ring-2 focus-within:ring-[var(--workout)]">
            <Timer className="h-3.5 w-3.5" aria-hidden="true" />
            Descanso:
            <input
              type="number"
              min={15}
              max={600}
              step={15}
              value={defaultRestSeconds}
              onChange={(e) => onChangeDefaultRest(Math.max(15, Number(e.target.value) || 90))}
              className="w-12 bg-transparent font-mono-tabular font-bold text-[var(--ink)] focus:outline-none text-right"
            />
            s
          </label>
        </div>
      </header>

      {(timerLeft > 0 || timerRunning) && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border-2 border-[var(--cartoon-border)] bg-[#1E3A8A] px-5 py-4 text-white shadow-[0_5px_0_var(--cartoon-shadow)]">
          <div className="flex items-center gap-3">
            <Timer className="h-6 w-6" aria-hidden="true" />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider opacity-80">Descanso entre séries</p>
              <p className="font-mono-tabular text-3xl font-bold leading-none mt-0.5">
                {mm}:{ss}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTimerLeft((s) => s + 15)}
              className="h-9 rounded-xl bg-white/20 px-3 text-xs font-bold hover:bg-white/30"
            >
              +15s
            </button>
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20 hover:bg-white/30"
              aria-label={timerRunning ? 'Pausar cronômetro' : 'Retomar cronômetro'}
            >
              {timerRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setTimerLeft(0);
              }}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20 hover:bg-white/30"
              aria-label="Zerar cronômetro"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* VISÃO ORGANIZADA DA ROTINA SEMANAL ESTILO HENVY (um bloco por dia, drag & drop + excluir) */}
      <section className="editorial-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold">Rotina semanal organizada</h2>
            <p className="text-xs font-medium text-[var(--ink-muted)] mt-0.5">
              Arraste e solte um treino para outro dia (ou use o seletor &ldquo;Mover&rdquo;), exclua treinos/exercícios e clique no dia para registrar séries.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setWeekAnchor((w) => addDays(w, -7))}
              aria-label="Semana anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setWeekAnchor(getWeekStartMonday(todayIso))}>
              Esta semana
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setWeekAnchor((w) => addDays(w, 7))}
              aria-label="Próxima semana"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          {weekDates.map((iso) => {
            const w = workouts.find((x) => x.workoutDate === iso);
            const dt = new Date(`${iso}T12:00:00`);
            const isSelected = iso === selectedDate;
            const isDropTarget = dragOverDate === iso;

            return (
              <div
                key={iso}
                draggable={Boolean(w)}
                onDragStart={() => w && setDraggedWorkoutId(w.id)}
                onDragEnd={() => {
                  setDraggedWorkoutId(null);
                  setDragOverDate(null);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverDate(iso);
                }}
                onDragLeave={() => setDragOverDate((cur) => (cur === iso ? null : cur))}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggedWorkoutId) moveWorkoutToDay(draggedWorkoutId, iso);
                  setDraggedWorkoutId(null);
                  setDragOverDate(null);
                }}
                className={`flex flex-col justify-between rounded-2xl border-2 p-3 transition-all min-h-[210px] ${
                  isDropTarget
                    ? 'border-dashed border-[#1E3A8A] bg-[var(--workout-pastel)]/60 scale-[1.01]'
                    : isSelected
                      ? 'border-[var(--cartoon-border)] bg-[var(--workout-soft)] shadow-[0_4px_0_var(--cartoon-shadow)]'
                      : 'border-[var(--line)] bg-[var(--bg)]/70 hover:border-[var(--cartoon-border)]'
                }`}
              >
                <div>
                  {/* Cabeçalho do bloco diário */}
                  <div className="flex items-center justify-between gap-1 pb-2 border-b border-[var(--line)]">
                    <button
                      type="button"
                      onClick={() => setSelectedDate(iso)}
                      className="text-left flex items-center gap-1.5 min-w-0"
                    >
                      {w && <GripVertical className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)] cursor-grab" aria-hidden="true" />}
                      <div>
                        <span className="block text-[10px] font-extrabold uppercase tracking-wider text-[var(--workout-ink)]">
                          {dt.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')}
                        </span>
                        <span className="font-mono-tabular text-sm font-bold">
                          {dt.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
                        </span>
                      </div>
                    </button>

                    {w && (
                      <button
                        type="button"
                        onClick={() => deleteWorkout(w.id)}
                        aria-label={`Excluir treino de ${dt.toLocaleDateString('pt-BR')}`}
                        title="Excluir treino deste dia"
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {/* Corpo do bloco diário */}
                  {w ? (
                    <div className="mt-2.5 space-y-2">
                      <button
                        type="button"
                        onClick={() => setSelectedDate(iso)}
                        className="w-full text-left"
                      >
                        <p className="font-display text-sm font-bold leading-snug line-clamp-2">
                          {w.title}
                        </p>
                      </button>

                      {w.isRestDay ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] px-2 py-0.5 text-[10px] font-bold text-[var(--workout-ink)]">
                          <Moon className="h-3 w-3" aria-hidden="true" /> Descanso ativo
                        </span>
                      ) : (
                        <ul className="space-y-1">
                          {w.exercises.map((ex) => (
                            <li
                              key={ex.id}
                              className="flex items-center justify-between gap-1 rounded-lg bg-[var(--surface)]/90 px-2 py-1 text-[11px]"
                            >
                              <span className="truncate font-semibold">
                                {ex.name}{' '}
                                <span className="text-[var(--ink-muted)] font-mono-tabular">
                                  ({ex.sets.length}x)
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={() => deleteExercise(w.id, ex.id)}
                                aria-label={`Excluir exercício ${ex.name}`}
                                className="shrink-0 text-[var(--ink-muted)] hover:text-[var(--danger)]"
                              >
                                <Trash2 className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </li>
                          ))}
                          {w.exercises.length === 0 && (
                            <li className="text-[11px] italic text-[var(--ink-muted)]">Sem exercícios ainda</li>
                          )}
                        </ul>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDate(iso);
                        ensureWorkout(iso, 'Novo Treino', false);
                      }}
                      className="mt-4 w-full rounded-xl border-2 border-dashed border-[var(--line-strong)] py-4 text-center text-xs font-bold text-[var(--ink-muted)] hover:border-[var(--workout)] hover:text-[var(--workout-ink)]"
                    >
                      + Criar treino
                    </button>
                  )}
                </div>

                {/* Alternativa acessível para mover treino de dia sem depender só de arrastar */}
                {w && (
                  <div className="mt-3 pt-2 border-t border-[var(--line)]">
                    <label className="flex items-center gap-1 text-[10px] font-bold text-[var(--ink-muted)]">
                      <ArrowRightLeft className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <select
                        aria-label={`Mover treino ${w.title} para outro dia`}
                        value={w.workoutDate}
                        onChange={(e) => moveWorkoutToDay(w.id, e.target.value)}
                        className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-1.5 py-1 text-[11px] font-semibold text-[var(--ink)]"
                      >
                        {weekDates.map((target) => (
                          <option key={target} value={target}>
                            {target === w.workoutDate
                              ? 'Mover dia…'
                              : `Mover → ${new Date(`${target}T12:00:00`).toLocaleDateString('pt-BR', {
                                  weekday: 'short',
                                  day: '2-digit',
                                })}`}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Editor Henvy do dia selecionado + Progressão de Carga */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="editorial-card p-5 sm:p-6 lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              {activeWorkout ? (
                <input
                  value={activeWorkout.title}
                  onChange={(e) =>
                    onChangeWorkouts(
                      workouts.map((w) =>
                        w.id === activeWorkout.id ? { ...w, title: e.target.value } : w
                      )
                    )
                  }
                  aria-label="Nome do treino do dia"
                  className="font-display text-2xl font-bold bg-transparent border-b-2 border-transparent focus:border-[var(--workout)] focus:outline-none"
                />
              ) : (
                <h2 className="font-display text-2xl font-bold">Nenhum treino neste dia</h2>
              )}
              <p className="text-xs font-semibold text-[var(--ink-muted)] mt-0.5 capitalize">
                {new Date(`${selectedDate}T12:00:00`).toLocaleDateString('pt-BR', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                })}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="secondary" onClick={() => toggleRestDay(selectedDate)}>
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                {activeWorkout?.isRestDay ? 'Cancelar descanso' : 'Dia de descanso'}
              </Button>
              {activeWorkout && !activeWorkout.isRestDay && (
                <>
                  <Button size="sm" variant="workout" onClick={markWorkoutDone}>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    {activeWorkout.completed ? 'Concluído' : 'Concluir treino'}
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => deleteWorkout(activeWorkout.id)}>
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Excluir treino
                  </Button>
                </>
              )}
            </div>
          </div>

          {activeWorkout?.isRestDay ? (
            <div className="rounded-3xl border-2 border-dashed border-[var(--workout)] bg-[var(--workout-soft)] p-8 text-center">
              <Moon className="h-8 w-8 mx-auto text-[var(--workout-ink)]" aria-hidden="true" />
              <p className="font-display text-xl font-bold mt-2">Dia de recuperação ativa</p>
              <p className="text-xs font-medium text-[var(--ink-muted)] mt-1">
                Este dia conta normalmente para manter sua chama azul de treino acesa.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {activeWorkout?.exercises.map((ex) => (
                <div
                  key={ex.id}
                  className="rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--bg)]/60 overflow-hidden"
                >
                  <div className="flex items-center justify-between px-4 py-3 border-b-2 border-[var(--line)] bg-[var(--workout-soft)]/50">
                    <div>
                      <h3 className="text-sm font-bold">{ex.name}</h3>
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--workout-ink)]">
                        {ex.muscleGroup}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button size="sm" variant="ghost" onClick={() => addSet(ex.id)}>
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Série
                      </Button>
                      <button
                        type="button"
                        onClick={() => deleteExercise(activeWorkout.id, ex.id)}
                        aria-label={`Remover exercício ${ex.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <div className="divide-y divide-[var(--line)]">
                    {ex.sets.map((st) => (
                      <div
                        key={st.id}
                        className={`grid grid-cols-12 items-center gap-2 px-4 py-2.5 text-sm transition-colors ${
                          st.completed ? 'bg-[var(--workout-soft)]/50' : ''
                        }`}
                      >
                        <span className="col-span-2 font-mono-tabular text-xs font-bold text-[var(--ink-muted)]">
                          Série {st.setNumber}
                        </span>
                        <label className="col-span-4 flex items-center gap-1 text-xs font-semibold text-[var(--ink-muted)]">
                          <input
                            type="number"
                            min={0}
                            step={0.5}
                            value={st.weightKg}
                            onChange={(e) =>
                              updateSetField(ex.id, st.id, 'weightKg', Number(e.target.value))
                            }
                            className="h-9 w-16 rounded-xl border-2 border-[var(--line)] bg-[var(--surface)] px-2 text-center font-mono-tabular text-sm font-bold text-[var(--ink)]"
                          />
                          kg
                        </label>
                        <label className="col-span-4 flex items-center gap-1 text-xs font-semibold text-[var(--ink-muted)]">
                          <input
                            type="number"
                            min={0}
                            value={st.reps}
                            onChange={(e) =>
                              updateSetField(ex.id, st.id, 'reps', Number(e.target.value))
                            }
                            className="h-9 w-14 rounded-xl border-2 border-[var(--line)] bg-[var(--surface)] px-2 text-center font-mono-tabular text-sm font-bold text-[var(--ink)]"
                          />
                          reps
                        </label>
                        <div className="col-span-2 flex justify-end">
                          <button
                            type="button"
                            onClick={() => toggleSet(ex.id, st.id)}
                            aria-label={`Marcar série ${st.setNumber} de ${ex.name} como concluída`}
                            aria-pressed={st.completed}
                            className={`flex h-11 w-11 items-center justify-center rounded-xl border-2 transition-all ${
                              st.completed
                                ? 'border-[var(--cartoon-border)] bg-[#1E3A8A] text-white'
                                : 'border-[var(--cartoon-border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:border-[#1E3A8A]'
                            }`}
                          >
                            <Check className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              <form onSubmit={handleAddExercise} className="grid gap-2 sm:grid-cols-12 pt-2">
                {!activeWorkout && (
                  <input
                    value={newWorkoutTitle}
                    onChange={(e) => setNewWorkoutTitle(e.target.value)}
                    placeholder="Nome do treino (ex.: Treino A)"
                    className="h-10 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--bg)] px-3 text-sm font-semibold sm:col-span-12"
                  />
                )}
                <input
                  required
                  value={newExName}
                  onChange={(e) => setNewExName(e.target.value)}
                  placeholder="Adicionar exercício (ex.: Agachamento)"
                  className="h-10 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--bg)] px-3 text-sm font-semibold sm:col-span-6"
                />
                <input
                  value={newExGroup}
                  onChange={(e) => setNewExGroup(e.target.value)}
                  placeholder="Grupo muscular"
                  className="h-10 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--bg)] px-3 text-sm font-semibold sm:col-span-3"
                />
                <Button type="submit" variant="workout" className="sm:col-span-3 h-10">
                  <Plus className="h-4 w-4" aria-hidden="true" /> Adicionar
                </Button>
              </form>
            </div>
          )}
        </section>

        <section className="editorial-card p-5 sm:p-6 lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[var(--workout-ink)]">
              <TrendingUp className="h-4 w-4" aria-hidden="true" /> Progressão de carga
            </div>
            <h2 className="font-display text-2xl font-bold mt-1">{progression.exercise}</h2>
            <p className="text-xs font-medium text-[var(--ink-muted)] mt-0.5">
              Maior carga registrada por sessão (kg).
            </p>
          </div>
          <div className="h-60 w-full mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={progression.points}>
                <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" />
                <XAxis dataKey="data" tick={{ fill: 'var(--ink-muted)', fontSize: 12 }} />
                <YAxis tick={{ fill: 'var(--ink-muted)', fontSize: 12 }} domain={['dataMin - 5', 'dataMax + 5']} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--cartoon-border)',
                    borderRadius: 16,
                    color: 'var(--ink)',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="carga"
                  name="Carga (kg)"
                  stroke="#1E3A8A"
                  strokeWidth={3}
                  dot={{ r: 5, fill: '#60A5FA', strokeWidth: 2, stroke: '#1E3A8A' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Bloco de Corrida (Distância em km + Tempo em minutos) */}
      <section className="editorial-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--workout-soft)] text-[var(--workout-ink)]">
              <Footprints className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold">Registro de Corrida</h2>
              <p className="text-xs font-medium text-[var(--ink-muted)]">
                Informe a distância (km) e o tempo (minutos) para acompanhar seu volume e ritmo médio.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular font-bold">
            <span className="rounded-full border border-[var(--cartoon-border)] bg-[var(--workout-soft)] px-3 py-1">
              Total: {runSummary.totalKm.toFixed(2)} km
            </span>
            <span className="rounded-full border border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-3 py-1">
              Média: {runSummary.avgPace > 0 ? `${runSummary.avgPace.toFixed(2)} min/km` : '—'}
            </span>
          </div>
        </div>

        <form onSubmit={handleAddRun} className="grid gap-2.5 sm:grid-cols-12">
          <input
            type="number"
            step="0.01"
            min="0.1"
            required
            value={runDistance}
            onChange={(e) => setRunDistance(e.target.value)}
            placeholder="Distância (km)"
            className="h-10 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-3 text-sm font-mono-tabular font-bold sm:col-span-4"
          />
          <input
            type="number"
            step="0.5"
            min="1"
            required
            value={runMinutes}
            onChange={(e) => setRunMinutes(e.target.value)}
            placeholder="Tempo (minutos)"
            className="h-10 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-3 text-sm font-mono-tabular font-bold sm:col-span-4"
          />
          <input
            type="date"
            value={runDate}
            onChange={(e) => setRunDate(e.target.value)}
            aria-label="Data da corrida"
            className="h-10 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-3 text-sm sm:col-span-2"
          />
          <Button type="submit" variant="workout" className="sm:col-span-2 h-10">
            <Plus className="h-4 w-4" aria-hidden="true" /> Registrar
          </Button>
        </form>

        {sortedRuns.length > 0 && (
          <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {sortedRuns.map((run) => {
              const pace = run.distanceKm > 0 ? run.durationMinutes / run.distanceKm : 0;
              return (
                <li
                  key={run.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border-2 border-[var(--line)] bg-[var(--surface-muted)] px-3.5 py-2.5"
                >
                  <div>
                    <p className="font-mono-tabular text-sm font-bold">
                      {run.distanceKm.toFixed(2)} km · {run.durationMinutes} min
                    </p>
                    <p className="text-xs text-[var(--ink-muted)] font-mono-tabular">
                      {new Date(`${run.runDate}T12:00:00`).toLocaleDateString('pt-BR')} ·{' '}
                      {pace.toFixed(2)} min/km
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onChangeRunningLogs(runningLogs.filter((r) => r.id !== run.id))}
                    aria-label="Excluir corrida"
                    className="text-[var(--ink-muted)] hover:text-[var(--danger)]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Calendário mensal exclusivo da aba Treino */}
      <DomainCalendar
        title="Calendário de treino (clique no dia para abrir o treino correspondente)"
        legend={workoutLegend}
        selectedDate={selectedDate}
        onSelectDate={handleSelectCalendarDate}
        highlightHex={colors.calendarHighlight}
        onChangeColor={(key, hex) => onChangeCalendarColor(key as keyof CalendarColors, hex)}
        getDayFillColors={getDayFillColors}
        getDayHoverItems={getDayHoverItems}
        getBadgesForDate={getBadgesForDate}
        renderDayDetails={(day) => {
          const w = workouts.find((x) => x.workoutDate === day);
          if (!w) {
            return (
              <div className="rounded-2xl border-2 border-dashed border-[var(--line-strong)] p-6 text-center text-sm font-medium text-[var(--ink-muted)]">
                Nenhum treino registrado neste dia.
              </div>
            );
          }
          return (
            <div className="rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--workout-soft)] p-4 space-y-2">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--workout-ink)]">
                {w.isRestDay ? 'Dia de descanso' : w.completed ? 'Treino concluído' : 'Treino planejado'}
              </p>
              <p className="font-display text-lg font-bold">{w.title}</p>
              {!w.isRestDay && (
                <ul className="text-xs font-semibold space-y-1 text-[var(--ink-muted)]">
                  {w.exercises.map((ex) => (
                    <li key={ex.id}>
                      • {ex.name} ({ex.sets.length} séries)
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        }}
      />
    </div>
  );
}
