import { useMemo, useState, type FormEvent } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  GraduationCap,
  Plus,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react';
import type {
  AppState,
  CalendarColors,
  StreakResult,
  TabId,
  WeeklyScheduleActivity,
} from '../types/domain';
import { resolveCalendarColors } from '../lib/demoData';
import { formatBRL } from '../lib/repository';
import { sanitizeText } from '../lib/security';
import { addDays, toIsoDate } from '../lib/streaks';
import {
  CartoonBook,
  CartoonDashboardBuddy,
  CartoonDumbbell,
  TAB_HERO_META,
} from '../components/CartoonArt';
import { DomainCalendar, type CalendarBadge, type CalendarHoverItem } from '../components/DomainCalendar';
import { FlameBadges } from '../components/FlameBadges';
import { Button } from '../components/ui/Button';

interface DashboardViewProps {
  state: AppState;
  streaks: StreakResult;
  onNavigate: (tab: TabId) => void;
  onLoadStarterData: () => void;
  onChangeCalendarColor: (key: keyof CalendarColors, hex: string) => void;
  onChangeWeeklyActivities: (items: WeeklyScheduleActivity[]) => void;
}

function getMondayOfWeek(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diff);
  return toIsoDate(dt);
}

const WEEKLY_COLOR_PRESETS = [
  { label: 'Roxo', hex: '#A855F7' },
  { label: 'Azul', hex: '#3B82F6' },
  { label: 'Verde', hex: '#22C55E' },
  { label: 'Amarelo', hex: '#EAB308' },
  { label: 'Laranja', hex: '#F97316' },
  { label: 'Rosa', hex: '#EC4899' },
];

const DEFAULT_HOURS = ['07:00', '08:00', '09:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '21:00'];

export function DashboardView({
  state,
  streaks,
  onNavigate,
  onLoadStarterData,
  onChangeCalendarColor,
  onChangeWeeklyActivities,
}: DashboardViewProps) {
  const todayIso = toIsoDate();
  const ym = todayIso.slice(0, 7);
  const colors = resolveCalendarColors(state.preferences.calendarColors);

  const [weekAnchor, setWeekAnchor] = useState(() => getMondayOfWeek(todayIso));
  const [actDate, setActDate] = useState(todayIso);
  const [actTime, setActTime] = useState('09:00');
  const [actTitle, setActTitle] = useState('');
  const [actColor, setActColor] = useState('#3B82F6');

  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekAnchor, i)),
    [weekAnchor]
  );

  const allTimeSlots = useMemo(() => {
    const set = new Set<string>(DEFAULT_HOURS);
    state.weeklyActivities
      .filter((a) => weekDays.includes(a.activityDate))
      .forEach((a) => set.add(a.timeSlot));
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [state.weeklyActivities, weekDays]);

  const handleAddWeeklyActivity = (e: FormEvent) => {
    e.preventDefault();
    const clean = sanitizeText(actTitle);
    if (!clean || !actTime) return;
    onChangeWeeklyActivities([
      ...state.weeklyActivities,
      {
        id: `wa-${Date.now()}`,
        title: clean,
        activityDate: actDate,
        timeSlot: actTime,
        colorHex: actColor,
      },
    ]);
    setActTitle('');
  };

  const legend = [
    { key: 'workout', label: 'Treino', colorKey: 'workout', colorHex: colors.workout, shape: 'square' as const },
    { key: 'study', label: 'Estudo', colorKey: 'study', colorHex: colors.study, shape: 'square' as const },
    { key: 'finance', label: 'Finanças', colorKey: 'financeExpense', colorHex: colors.financeExpense, shape: 'square' as const },
  ];

  const monthlySummary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of state.transactions) {
      if (!tx.transactionDate.startsWith(ym)) continue;
      if (tx.type === 'entrada') income += tx.amountCents;
      else expense += tx.amountCents;
    }
    return { income, expense, balance: income - expense };
  }, [state.transactions, ym]);

  const lastRead = state.readingItems
    .filter((r) => r.status === 'lendo')
    .sort((a, b) => b.lastReadAt.localeCompare(a.lastReadAt))[0];

  const isBrandNew =
    state.readingItems.length === 0 &&
    state.workouts.length === 0 &&
    state.studySessions.length === 0 &&
    state.studyAssessments.length === 0 &&
    state.transactions.length === 0;

  const getDayFillColors = (iso: string): string[] => {
    const fills: string[] = [];
    if (state.workouts.some((w) => w.workoutDate === iso)) {
      fills.push(colors.workout);
    }
    const dayStudy = state.studySessions.filter((s) => s.sessionDate === iso);
    if (dayStudy.length > 0) {
      dayStudy.forEach((s) => fills.push(s.colorHex || colors.study));
    }
    if (state.transactions.some((t) => t.transactionDate === iso)) {
      fills.push(colors.financeExpense);
    }
    return fills;
  };

  const getBadgesForDate = (iso: string): CalendarBadge[] => {
    const badges: CalendarBadge[] = [];
    if (state.studyAssessments.some((a) => a.assessmentDate === iso && a.kind === 'simulado')) {
      badges.push({ key: 'simulado', label: 'Simulado', colorHex: colors.simulado, shape: 'circle' });
    }
    if (state.studyAssessments.some((a) => a.assessmentDate === iso && a.kind === 'redacao')) {
      badges.push({ key: 'redacao', label: 'Redação', colorHex: colors.redacao, shape: 'square' });
    }
    if (state.studyAssessments.some((a) => a.assessmentDate === iso && a.kind === 'prova')) {
      badges.push({ key: 'prova', label: 'Prova', colorHex: colors.prova, shape: 'triangle' });
    }
    return badges;
  };

  const getDayHoverItems = (iso: string): CalendarHoverItem[] => {
    const items: CalendarHoverItem[] = [];
    state.workouts
      .filter((w) => w.workoutDate === iso)
      .forEach((w) =>
        items.push({
          label: w.isRestDay ? 'Treino: Dia de descanso' : `Treino: ${w.title}`,
          colorHex: colors.workout,
        })
      );
    state.studySessions
      .filter((s) => s.sessionDate === iso)
      .forEach((s) =>
        items.push({
          label: `Estudo: ${s.subject}`,
          colorHex: s.colorHex || colors.study,
        })
      );
    state.studyAssessments
      .filter((a) => a.assessmentDate === iso)
      .forEach((a) =>
        items.push({
          label: `${a.kind.toUpperCase()}: ${a.title}`,
          colorHex:
            a.kind === 'simulado'
              ? colors.simulado
              : a.kind === 'redacao'
                ? colors.redacao
                : colors.prova,
        })
      );
    state.transactions
      .filter((t) => t.transactionDate === iso)
      .forEach((t) =>
        items.push({
          label: `${t.description} (${formatBRL(t.amountCents)})`,
          colorHex: t.type === 'entrada' ? colors.financeIncome : colors.financeExpense,
        })
      );
    return items;
  };

  return (
    <div className="space-y-6">
      <header
        className={`editorial-card ${TAB_HERO_META.dashboard.bgClass} p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4`}
      >
        <div className="flex items-center gap-4">
          <CartoonDashboardBuddy className="h-20 w-20 shrink-0" />
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              {new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight mt-0.5">
              Olá, {state.preferences.displayName}!
            </h1>
            <p className="text-xs sm:text-sm font-semibold text-[var(--ink-muted)] mt-0.5">
              {TAB_HERO_META.dashboard.subtitle}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {isBrandNew && (
            <Button size="sm" variant="study" onClick={onLoadStarterData}>
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Carregar dados de exemplo
            </Button>
          )}
          <div className="hidden lg:block">
            <FlameBadges streaks={streaks} />
          </div>
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('leitura')}
          className="editorial-card bg-[var(--reading-soft)] p-5 text-left flex flex-col justify-between min-h-[140px]"
        >
          <div className="flex items-center justify-between text-xs text-[var(--reading-ink)]">
            <span className="uppercase tracking-wider font-extrabold">Continuar lendo</span>
            <CartoonBook className="h-7 w-7" />
          </div>
          <div className="mt-2">
            <p className="font-display text-xl font-bold truncate">
              {lastRead ? lastRead.title : 'Nenhuma obra ativa'}
            </p>
            <p className="text-xs font-semibold text-[var(--ink-muted)] mt-0.5 font-mono-tabular">
              {lastRead
                ? `${lastRead.progressUnit === 'capitulo' ? 'Cap.' : 'Pág.'} ${lastRead.currentProgress}${
                    lastRead.totalProgress ? ` / ${lastRead.totalProgress}` : ''
                  }`
                : 'Adicionar livro ou mangá'}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('treino')}
          className="editorial-card bg-[var(--workout-soft)] p-5 text-left flex flex-col justify-between min-h-[140px]"
        >
          <div className="flex items-center justify-between text-xs text-[var(--workout-ink)]">
            <span className="uppercase tracking-wider font-extrabold">Chama de Treino</span>
            <CartoonDumbbell className="h-7 w-7" />
          </div>
          <div className="mt-2">
            <p className="font-mono-tabular text-3xl font-bold text-[var(--workout-ink)]">
              {streaks.workoutStreak}d
            </p>
            <p className="text-xs font-semibold text-[var(--ink-muted)] mt-0.5">
              {streaks.workoutRestToday
                ? 'Descanso registrado (conta hoje!)'
                : streaks.workoutLitToday
                  ? 'Treino de hoje concluído'
                  : 'Pendente para acender hoje'}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('estudos')}
          className="editorial-card bg-[var(--study-soft)] p-5 text-left flex flex-col justify-between min-h-[140px]"
        >
          <div className="flex items-center justify-between text-xs text-[var(--study-ink)]">
            <span className="uppercase tracking-wider font-extrabold">Chama de Estudo</span>
            <GraduationCap className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="mt-2">
            <p className="font-mono-tabular text-3xl font-bold text-[var(--study-ink)]">
              {streaks.studyStreak}d
            </p>
            <p className="text-xs font-semibold text-[var(--ink-muted)] mt-0.5">
              {streaks.studyLitToday ? 'Meta de estudo batida hoje' : 'Marque sua matéria de hoje'}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('financas')}
          className="editorial-card bg-[var(--finance-soft)] p-5 text-left flex flex-col justify-between min-h-[140px]"
        >
          <div className="flex items-center justify-between text-xs text-[var(--finance-ink)]">
            <span className="uppercase tracking-wider font-extrabold">Saldo do mês</span>
            <Wallet className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="mt-2">
            <p className="font-mono-tabular text-2xl font-bold text-[var(--finance-ink)]">
              {formatBRL(monthlySummary.balance)}
            </p>
            <p className="text-xs font-semibold text-[var(--ink-muted)] mt-0.5 font-mono-tabular">
              +{formatBRL(monthlySummary.income)} · -{formatBRL(monthlySummary.expense)}
            </p>
          </div>
        </button>
      </section>

      {/* Calendário Semanal com Horários na Visão Geral */}
      <section className="editorial-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
              Agenda da semana (com horários)
            </p>
            <h2 className="font-display text-2xl font-bold mt-0.5">
              Semana de{' '}
              {new Date(`${weekDays[0]}T12:00:00`).toLocaleDateString('pt-BR', {
                day: '2-digit',
                month: 'short',
              })}{' '}
              a{' '}
              {new Date(`${weekDays[6]}T12:00:00`).toLocaleDateString('pt-BR', {
                day: '2-digit',
                month: 'short',
              })}
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setWeekAnchor((w) => addDays(w, -7))}
              aria-label="Semana anterior"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setWeekAnchor(getMondayOfWeek(todayIso))}>
              Semana atual
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setWeekAnchor((w) => addDays(w, 7))}
              aria-label="Próxima semana"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        {/* Formulário para adicionar atividade em qualquer horário e cor */}
        <form onSubmit={handleAddWeeklyActivity} className="grid gap-2.5 sm:grid-cols-12 items-center">
          <input
            required
            value={actTitle}
            onChange={(e) => setActTitle(e.target.value)}
            placeholder="Atividade (ex.: Estudar Biologia, Corrida, Reunião)"
            className="h-10 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-3 text-sm font-semibold sm:col-span-4"
          />
          <select
            value={actDate}
            onChange={(e) => setActDate(e.target.value)}
            aria-label="Dia da semana"
            className="h-10 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-2.5 text-xs font-bold sm:col-span-3"
          >
            {weekDays.map((iso) => (
              <option key={iso} value={iso}>
                {new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', {
                  weekday: 'short',
                  day: '2-digit',
                  month: '2-digit',
                })}
              </option>
            ))}
          </select>
          <input
            type="time"
            required
            value={actTime}
            onChange={(e) => setActTime(e.target.value)}
            aria-label="Horário da atividade"
            className="h-10 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-2.5 text-sm font-mono-tabular font-bold sm:col-span-2"
          />
          <div className="flex items-center gap-1 sm:col-span-2">
            {WEEKLY_COLOR_PRESETS.slice(0, 4).map((c) => (
              <button
                key={c.hex}
                type="button"
                onClick={() => setActColor(c.hex)}
                aria-label={`Cor ${c.label}`}
                className={`h-6 w-6 rounded-full border-2 ${
                  actColor.toLowerCase() === c.hex.toLowerCase()
                    ? 'border-[var(--cartoon-border)] scale-110'
                    : 'border-transparent'
                }`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
            <input
              type="color"
              value={actColor}
              onChange={(e) => setActColor(e.target.value)}
              aria-label="Cor personalizada da atividade"
              className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
            />
          </div>
          <Button type="submit" variant="primary" className="h-10 sm:col-span-1 px-2">
            <Plus className="h-4 w-4" aria-hidden="true" />
          </Button>
        </form>

        {/* Grade semanal com horários */}
        <div className="overflow-x-auto rounded-2xl border-2 border-[var(--cartoon-border)]">
          <table className="w-full min-w-[760px] text-xs border-collapse">
            <thead>
              <tr className="bg-[var(--surface-muted)] border-b-2 border-[var(--line)]">
                <th className="p-2.5 text-left font-extrabold uppercase tracking-wider text-[var(--ink-muted)] w-20">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" /> Hora
                  </span>
                </th>
                {weekDays.map((iso) => {
                  const dt = new Date(`${iso}T12:00:00`);
                  const isToday = iso === todayIso;
                  return (
                    <th
                      key={iso}
                      className={`p-2.5 text-left font-extrabold uppercase tracking-wider border-l border-[var(--line)] ${
                        isToday ? 'bg-[var(--study-soft)] text-[var(--ink)]' : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActDate(iso)}
                        className="text-left hover:underline"
                      >
                        {dt.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })}
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {allTimeSlots.map((slot) => (
                <tr key={slot}>
                  <td className="p-2 font-mono-tabular font-bold text-[var(--ink-muted)] bg-[var(--surface-muted)]/40 align-top">
                    <button
                      type="button"
                      onClick={() => setActTime(slot)}
                      className="hover:underline"
                      title={`Selecionar horário ${slot}`}
                    >
                      {slot}
                    </button>
                  </td>
                  {weekDays.map((iso) => {
                    const cellItems = state.weeklyActivities.filter(
                      (a) => a.activityDate === iso && a.timeSlot === slot
                    );
                    return (
                      <td
                        key={`${iso}-${slot}`}
                        onClick={() => {
                          setActDate(iso);
                          setActTime(slot);
                        }}
                        className="p-1.5 border-l border-[var(--line)] align-top min-w-[100px] cursor-pointer hover:bg-[var(--surface-muted)]/40"
                      >
                        <div className="space-y-1">
                          {cellItems.map((item) => (
                            <div
                              key={item.id}
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center justify-between gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-white shadow-sm"
                              style={{ backgroundColor: item.colorHex }}
                            >
                              <span className="truncate drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)]">
                                {item.title}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  onChangeWeeklyActivities(
                                    state.weeklyActivities.filter((x) => x.id !== item.id)
                                  )
                                }
                                aria-label={`Remover ${item.title}`}
                                className="shrink-0 opacity-85 hover:opacity-100"
                              >
                                <Trash2 className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <DomainCalendar
        title="Calendário geral integrado"
        legend={legend}
        getDayFillColors={getDayFillColors}
        getDayHoverItems={getDayHoverItems}
        getBadgesForDate={getBadgesForDate}
        highlightHex={colors.calendarHighlight}
        onChangeColor={(key, hex) => onChangeCalendarColor(key as keyof CalendarColors, hex)}
        renderDayDetails={(day) => {
          const dayWorkouts = state.workouts.filter((w) => w.workoutDate === day);
          const dayStudy = state.studySessions.filter((s) => s.sessionDate === day);
          const dayAssessments = state.studyAssessments.filter((a) => a.assessmentDate === day);
          const dayFinance = state.transactions.filter((t) => t.transactionDate === day);

          if (
            dayWorkouts.length === 0 &&
            dayStudy.length === 0 &&
            dayAssessments.length === 0 &&
            dayFinance.length === 0
          ) {
            return (
              <div className="rounded-2xl border-2 border-dashed border-[var(--line-strong)] p-6 text-center text-sm font-medium text-[var(--ink-muted)]">
                Nenhum evento registrado neste dia.
              </div>
            );
          }

          return (
            <>
              {dayWorkouts.map((w) => (
                <div
                  key={w.id}
                  className="rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--workout-soft)] p-3"
                >
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--workout-ink)] flex items-center gap-1.5">
                    <Dumbbell className="h-3.5 w-3.5" aria-hidden="true" />
                    Treino {w.isRestDay ? '· Descanso' : ''}
                  </p>
                  <p className="text-sm font-bold mt-0.5">{w.title}</p>
                </div>
              ))}
              {dayStudy.map((s) => (
                <div
                  key={s.id}
                  className="rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--study-soft)] p-3"
                >
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--study-ink)] flex items-center gap-1.5">
                    <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                    Estudo · {s.completed ? 'Concluído' : 'Pendente'}
                  </p>
                  <p className="text-sm font-bold mt-0.5">{s.subject}</p>
                </div>
              ))}
              {dayAssessments.map((a) => (
                <div
                  key={a.id}
                  className="rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--prova-soft)] p-3"
                >
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--prova-ink)]">
                    {a.kind.toUpperCase()}
                  </p>
                  <p className="text-sm font-bold mt-0.5">{a.title}</p>
                </div>
              ))}
              {dayFinance.map((t) => (
                <div
                  key={t.id}
                  className="rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--finance-soft)] p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--finance-ink)]">
                      {t.category}
                    </p>
                    <p className="text-sm font-bold truncate">{t.description}</p>
                  </div>
                  <span className="font-mono-tabular text-xs font-bold shrink-0">
                    {t.type === 'entrada' ? '+' : '-'}
                    {formatBRL(t.amountCents)}
                  </span>
                </div>
              ))}
              <div className="pt-2 flex flex-wrap gap-2">
                <Button size="sm" variant="reading" onClick={() => onNavigate('leitura')}>
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" /> Mangás
                </Button>
                <Button size="sm" variant="workout" onClick={() => onNavigate('treino')}>
                  Treino
                </Button>
                <Button size="sm" variant="study" onClick={() => onNavigate('estudos')}>
                  Estudo
                </Button>
              </div>
            </>
          );
        }}
      />
    </div>
  );
}
