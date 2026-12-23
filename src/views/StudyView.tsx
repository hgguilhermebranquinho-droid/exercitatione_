import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Bell,
  BookMarked,
  CalendarCheck2,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  FileCheck2,
  FileText,
  Link2,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  AssessmentKind,
  CalendarColors,
  StreakResult,
  StudyAssessment,
  StudyScheduleItem,
  StudySession,
} from '../types/domain';
import { resolveCalendarColors } from '../lib/demoData';
import { enableDailyStudyPush } from '../lib/pwa';
import { sanitizeText } from '../lib/security';
import { toIsoDate } from '../lib/streaks';
import {
  CartoonCuriousOwl,
  CartoonStudyFlame,
  TAB_HERO_META,
} from '../components/CartoonArt';
import { DomainCalendar, type CalendarBadge, type CalendarHoverItem } from '../components/DomainCalendar';
import { Button } from '../components/ui/Button';

interface StudyViewProps {
  schedules: StudyScheduleItem[];
  sessions: StudySession[];
  assessments: StudyAssessment[];
  streaks: StreakResult;
  calendarColors?: Partial<CalendarColors>;
  onChangeCalendarColor: (key: keyof CalendarColors, hex: string) => void;
  onChangeSchedules: (items: StudyScheduleItem[]) => void;
  onChangeSessions: (items: StudySession[]) => void;
  onChangeAssessments: (items: StudyAssessment[]) => void;
}

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

const ASSESSMENT_META: Record<
  AssessmentKind,
  { label: string; bg: string; ink: string; icon: typeof FileCheck2 }
> = {
  simulado: {
    label: 'Simulado',
    bg: 'bg-[var(--simulado-soft)]',
    ink: 'text-[var(--simulado-ink)]',
    icon: FileCheck2,
  },
  redacao: {
    label: 'Redação',
    bg: 'bg-[var(--redacao-soft)]',
    ink: 'text-[var(--redacao-ink)]',
    icon: FileText,
  },
  prova: {
    label: 'Prova',
    bg: 'bg-[var(--prova-soft)]',
    ink: 'text-[var(--prova-ink)]',
    icon: CalendarCheck2,
  },
};

export function StudyView({
  schedules,
  sessions,
  assessments,
  streaks,
  calendarColors,
  onChangeCalendarColor,
  onChangeSchedules,
  onChangeSessions,
  onChangeAssessments,
}: StudyViewProps) {
  const todayIso = toIsoDate();
  const colors = resolveCalendarColors(calendarColors);
  const [selectedDay, setSelectedDay] = useState(todayIso);
  const [activeSubTab, setActiveSubTab] = useState<'overview' | 'control'>('overview');
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [newClassLink, setNewClassLink] = useState('');
  const [pushStatus, setPushStatus] = useState<string | null>(null);

  const [sessSubject, setSessSubject] = useState('');
  const [sessDate, setSessDate] = useState(todayIso);
  const [sessDuration, setSessDuration] = useState('60');
  const [sessColor, setSessColor] = useState('#A855F7');

  const SUBJECT_COLORS = [
    { label: 'Roxo', hex: '#A855F7' },
    { label: 'Laranja', hex: '#FB923C' },
    { label: 'Azul', hex: '#38BDF8' },
    { label: 'Menta', hex: '#2DD4BF' },
    { label: 'Rosa', hex: '#F472B6' },
    { label: 'Verde', hex: '#4ADE80' },
  ];

  const [assessKind, setAssessKind] = useState<AssessmentKind>('simulado');
  const [assessTitle, setAssessTitle] = useState('');
  const [assessDate, setAssessDate] = useState(todayIso);
  const [assessCorrect, setAssessCorrect] = useState('');
  const [assessTotal, setAssessTotal] = useState('');
  const [assessScore, setAssessScore] = useState('');

  const [schedSubject, setSchedSubject] = useState('');
  const [schedDay, setSchedDay] = useState(new Date().getDay());
  const [schedStart, setSchedStart] = useState('08:00');
  const [schedEnd, setSchedEnd] = useState('09:30');

  // Ao clicar em qualquer data do calendário, sincroniza automaticamente os campos de data abaixo
  const handleSelectDate = (iso: string) => {
    setSelectedDay(iso);
    setAssessDate(iso);
    setSessDate(iso);
  };

  const studyLegend = [
    { key: 'session', label: 'Matéria (cor no dia)', colorKey: 'study', colorHex: colors.study, shape: 'square' as const },
    { key: 'simulado', label: 'Simulado', colorKey: 'simulado', colorHex: colors.simulado, shape: 'circle' as const },
    { key: 'redacao', label: 'Redação', colorKey: 'redacao', colorHex: colors.redacao, shape: 'square' as const },
    { key: 'prova', label: 'Prova', colorKey: 'prova', colorHex: colors.prova, shape: 'triangle' as const },
  ];

  const handleEnablePush = async () => {
    const res = await enableDailyStudyPush();
    setPushStatus(res.message);
  };

  const handleAddSession = (e: FormEvent) => {
    e.preventDefault();
    const clean = sanitizeText(sessSubject);
    if (!clean) return;
    onChangeSessions([
      ...sessions,
      {
        id: `ss-${Date.now()}`,
        subject: clean,
        sessionDate: sessDate,
        durationMinutes: Math.max(5, Number(sessDuration) || 60),
        completed: false,
        colorHex: sessColor,
        notes: '',
      },
    ]);
    setSessSubject('');
  };

  const handleAddAssessment = (e: FormEvent) => {
    e.preventDefault();
    const clean = sanitizeText(assessTitle);
    if (!clean) return;

    const newItem: StudyAssessment = {
      id: `as-${Date.now()}`,
      kind: assessKind,
      title: clean,
      assessmentDate: assessDate,
      correctCount: assessKind === 'simulado' && assessCorrect !== '' ? Math.max(0, Number(assessCorrect)) : null,
      totalQuestions: assessKind === 'simulado' && assessTotal !== '' ? Math.max(1, Number(assessTotal)) : null,
      score:
        (assessKind === 'redacao' || assessKind === 'prova') && assessScore !== ''
          ? Math.max(0, Number(assessScore))
          : null,
      notes: '',
    };

    onChangeAssessments([newItem, ...assessments]);
    setAssessTitle('');
    setAssessCorrect('');
    setAssessTotal('');
    setAssessScore('');
    setSelectedDay(assessDate);
  };

  const handleAddSchedule = (e: FormEvent) => {
    e.preventDefault();
    const clean = sanitizeText(schedSubject);
    if (!clean) return;
    onChangeSchedules([
      ...schedules,
      {
        id: `sc-${Date.now()}`,
        subject: clean,
        dayOfWeek: schedDay,
        startTime: schedStart,
        endTime: schedEnd,
        colorHex: colors.study,
      },
    ]);
    setSchedSubject('');
  };

  const toggleSession = (id: string) => {
    onChangeSessions(sessions.map((s) => (s.id === id ? { ...s, completed: !s.completed } : s)));
  };

  const openSubjectControl = (sessionId: string) => {
    setActiveSessionId(sessionId);
    setActiveSubTab('control');
  };

  const controlledSession = sessions.find((s) => s.id === activeSessionId) ?? null;

  const updateControlledSession = (patch: Partial<StudySession>) => {
    if (!controlledSession) return;
    onChangeSessions(
      sessions.map((s) => (s.id === controlledSession.id ? { ...s, ...patch } : s))
    );
  };

  const handleAddClassLink = (e: FormEvent) => {
    e.preventDefault();
    if (!controlledSession) return;
    const raw = newClassLink.trim();
    if (!raw) return;
    const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const existing = controlledSession.classLinks ?? [];
    updateControlledSession({ classLinks: [...existing, normalized] });
    setNewClassLink('');
  };

  const getDayHoverItems = (iso: string): CalendarHoverItem[] => {
    const items: CalendarHoverItem[] = [];
    sessions
      .filter((s) => s.sessionDate === iso)
      .forEach((s) =>
        items.push({
          label: `${s.subject} (${s.completed ? 'Concluída' : 'Pendente'})`,
          colorHex: s.colorHex || colors.study,
        })
      );
    assessments
      .filter((a) => a.assessmentDate === iso)
      .forEach((a) =>
        items.push({
          label: `${ASSESSMENT_META[a.kind].label}: ${a.title}`,
          colorHex:
            a.kind === 'simulado'
              ? colors.simulado
              : a.kind === 'redacao'
                ? colors.redacao
                : colors.prova,
        })
      );
    return items;
  };

  const getDayFillColors = (iso: string): string[] => {
    return sessions
      .filter((s) => s.sessionDate === iso)
      .map((s) => s.colorHex || colors.study);
  };

  const getBadgesForDate = (iso: string): CalendarBadge[] => {
    const badges: CalendarBadge[] = [];
    if (assessments.some((a) => a.assessmentDate === iso && a.kind === 'simulado')) {
      badges.push({ key: 'simulado', label: 'Simulado', colorHex: colors.simulado, shape: 'circle' });
    }
    if (assessments.some((a) => a.assessmentDate === iso && a.kind === 'redacao')) {
      badges.push({ key: 'redacao', label: 'Redação', colorHex: colors.redacao, shape: 'square' });
    }
    if (assessments.some((a) => a.assessmentDate === iso && a.kind === 'prova')) {
      badges.push({ key: 'prova', label: 'Prova', colorHex: colors.prova, shape: 'triangle' });
    }
    return badges;
  };

  const sortedSessions = useMemo(
    () => [...sessions].sort((a, b) => b.sessionDate.localeCompare(a.sessionDate)),
    [sessions]
  );

  const sortedAssessments = useMemo(
    () => [...assessments].sort((a, b) => b.assessmentDate.localeCompare(a.assessmentDate)),
    [assessments]
  );

  return (
    <div className="space-y-6">
      <header
        className={`editorial-card ${TAB_HERO_META.estudos.bgClass} p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4`}
      >
        <div className="flex items-center gap-4">
          <CartoonCuriousOwl className="h-20 w-20 shrink-0" />
          <div>
            <span className={`inline-block rounded-full border border-[var(--cartoon-border)] px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider ${TAB_HERO_META.estudos.badgeClass}`}>
              Aba 2 · {TAB_HERO_META.estudos.title}
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight mt-1">
              Rotina de estudos
            </h1>
            <p className="text-xs sm:text-sm font-semibold text-[var(--ink-muted)] mt-0.5">
              {TAB_HERO_META.estudos.subtitle}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="cartoon-pill flex items-center gap-2 rounded-full bg-[var(--finance-soft)] px-3.5 py-1.5 text-sm text-[var(--finance-ink)]">
            <CartoonStudyFlame lit={streaks.studyLitToday || streaks.studyStreak > 0} className="h-5 w-5" />
            <span className="font-mono-tabular font-bold">{streaks.studyStreak} dia(s)</span>
          </div>
          <Button variant="study" onClick={handleEnablePush}>
            <Bell className="h-4 w-4" aria-hidden="true" /> Ativar lembrete push
          </Button>
        </div>
      </header>

      {pushStatus && (
        <div className="rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--study-soft)] px-4 py-2.5 text-xs font-bold text-[var(--study-ink)]">
          {pushStatus}
        </div>
      )}

      {/* Switcher de sub-abas dentro de Estudos */}
      <div className="inline-flex flex-wrap gap-2 rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--surface)] p-1.5 shadow-[0_3px_0_var(--cartoon-shadow)]">
        <button
          type="button"
          onClick={() => setActiveSubTab('overview')}
          className={`rounded-xl px-4 py-2 text-xs font-extrabold uppercase tracking-wider transition-all ${
            activeSubTab === 'overview'
              ? 'bg-[var(--study-pastel)] text-[var(--study-ink)] border-2 border-[var(--cartoon-border)]'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
          }`}
        >
          Calendário &amp; Rotina
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('control')}
          className={`rounded-xl px-4 py-2 text-xs font-extrabold uppercase tracking-wider transition-all flex items-center gap-1.5 ${
            activeSubTab === 'control'
              ? 'bg-[var(--study-pastel)] text-[var(--study-ink)] border-2 border-[var(--cartoon-border)]'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
          }`}
        >
          <BookMarked className="h-3.5 w-3.5" aria-hidden="true" />
          Controle da Matéria
          {controlledSession ? `: ${controlledSession.subject}` : ''}
        </button>
      </div>

      {activeSubTab === 'control' ? (
        <section className="editorial-card p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[var(--line)] pb-4">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
                Sub-aba de controle detalhado
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold mt-0.5">
                {controlledSession ? controlledSession.subject : 'Selecione uma matéria no calendário'}
              </h2>
              {controlledSession && (
                <p className="text-xs font-mono-tabular font-semibold text-[var(--ink-muted)] mt-1">
                  Data: {new Date(`${controlledSession.sessionDate}T12:00:00`).toLocaleDateString('pt-BR')} ·{' '}
                  {controlledSession.completed ? 'Concluída' : 'Pendente'}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              {controlledSession && (
                <Button size="sm" variant="study" onClick={() => toggleSession(controlledSession.id)}>
                  {controlledSession.completed ? 'Marcar pendente' : 'Concluir matéria'}
                </Button>
              )}
              <Button size="sm" variant="secondary" onClick={() => setActiveSubTab('overview')}>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Voltar ao calendário
              </Button>
            </div>
          </div>

          {!controlledSession ? (
            <div className="space-y-4">
              <p className="text-sm font-medium text-[var(--ink-muted)]">
                Clique em qualquer matéria marcada no calendário de estudos (ou escolha uma abaixo) para gerenciar conteúdo, questões, tempo de aula, links e anotações:
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {sortedSessions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => openSubjectControl(s.id)}
                    className="rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] p-3.5 text-left hover:opacity-95"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full border border-black/30 shrink-0"
                        style={{ backgroundColor: s.colorHex || colors.study }}
                      />
                      <span className="font-bold text-sm truncate">{s.subject}</span>
                    </div>
                    <p className="text-xs font-mono-tabular text-[var(--ink-muted)] mt-1">
                      {new Date(`${s.sessionDate}T12:00:00`).toLocaleDateString('pt-BR')}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                <div>
                  <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
                    Conteúdo a estudar
                  </label>
                  <textarea
                    rows={3}
                    value={controlledSession.studyContent ?? ''}
                    onChange={(e) => updateControlledSession({ studyContent: e.target.value })}
                    placeholder="Ex.: Capítulos 3 e 4, listas de exercícios, tópicos principais..."
                    className="w-full rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] p-3 text-sm font-medium"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
                      Número de questões resolvidas
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={controlledSession.questionsSolved ?? 0}
                      onChange={(e) =>
                        updateControlledSession({
                          questionsSolved: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="h-11 w-full rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-3 text-sm font-mono-tabular font-bold"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
                      Tempo de aula (minutos)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={controlledSession.classMinutes ?? controlledSession.durationMinutes}
                      onChange={(e) =>
                        updateControlledSession({
                          classMinutes: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="h-11 w-full rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-3 text-sm font-mono-tabular font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
                    Outras anotações relevantes
                  </label>
                  <textarea
                    rows={4}
                    value={controlledSession.notes}
                    onChange={(e) => updateControlledSession({ notes: e.target.value })}
                    placeholder="Dúvidas, pontos de revisão, fórmulas, resumos..."
                    className="w-full rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] p-3 text-sm font-medium"
                  />
                </div>
              </div>

              <div className="space-y-4 lg:col-span-5">
                <div className="rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] p-4 space-y-3">
                  <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
                    <Link2 className="h-3.5 w-3.5" aria-hidden="true" /> Links de aulas
                  </p>
                  <form onSubmit={handleAddClassLink} className="flex gap-2">
                    <input
                      value={newClassLink}
                      onChange={(e) => setNewClassLink(e.target.value)}
                      placeholder="https://youtube.com/..."
                      className="h-10 flex-1 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--surface)] px-3 text-xs"
                    />
                    <Button type="submit" size="sm" variant="study" className="h-10">
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </form>

                  {(controlledSession.classLinks ?? []).length === 0 ? (
                    <p className="text-xs text-[var(--ink-muted)] italic">Nenhum link adicionado ainda.</p>
                  ) : (
                    <ul className="space-y-2">
                      {(controlledSession.classLinks ?? []).map((link, idx) => (
                        <li
                          key={`${link}-${idx}`}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs"
                        >
                          <a
                            href={link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1.5 truncate font-semibold hover:underline"
                          >
                            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{link}</span>
                          </a>
                          <button
                            type="button"
                            onClick={() =>
                              updateControlledSession({
                                classLinks: (controlledSession.classLinks ?? []).filter((_, i) => i !== idx),
                              })
                            }
                            aria-label="Remover link"
                            className="text-[var(--ink-muted)] hover:text-[var(--danger)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      ) : (
        <>
      {/* Calendário exclusivo da aba Estudos (clique no dia atualiza os formulários abaixo!) */}
      <DomainCalendar
        title="Calendário de estudos (passe o mouse na data para ver compromissos · clique na matéria para abrir controle)"
        legend={studyLegend}
        selectedDate={selectedDay}
        onSelectDate={handleSelectDate}
        highlightHex={colors.calendarHighlight}
        onChangeColor={(key, hex) => onChangeCalendarColor(key as keyof CalendarColors, hex)}
        getDayFillColors={getDayFillColors}
        getDayHoverItems={getDayHoverItems}
        getBadgesForDate={getBadgesForDate}
        renderDayDetails={(day) => {
          const daySessions = sessions.filter((s) => s.sessionDate === day);
          const dayAssessments = assessments.filter((a) => a.assessmentDate === day);

          if (daySessions.length === 0 && dayAssessments.length === 0) {
            return (
              <div className="rounded-2xl border-2 border-dashed border-[var(--line-strong)] p-6 text-center text-sm font-medium text-[var(--ink-muted)]">
                Nenhuma matéria, simulado, redação ou prova nesta data. Use os formulários abaixo (já preenchidos com este dia!).
              </div>
            );
          }

          return (
            <>
              {daySessions.map((s) => (
                <div
                  key={s.id}
                  className="rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--study-soft)] p-3 flex items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() => openSubjectControl(s.id)}
                    className="text-left flex-1 min-w-0 group"
                  >
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--study-ink)]">
                      Matéria · {s.completed ? 'Concluída' : 'Pendente'} (clique para controlar)
                    </p>
                    <p className="text-sm font-bold truncate group-hover:underline">{s.subject}</p>
                  </button>
                  <Button size="sm" variant="secondary" onClick={() => toggleSession(s.id)}>
                    {s.completed ? 'Feito' : 'Concluir'}
                  </Button>
                </div>
              ))}
              {dayAssessments.map((a) => {
                const meta = ASSESSMENT_META[a.kind];
                return (
                  <div
                    key={a.id}
                    className={`rounded-2xl border-2 border-[var(--cartoon-border)] ${meta.bg} p-3`}
                  >
                    <p className={`text-[11px] font-extrabold uppercase tracking-wider ${meta.ink}`}>
                      {meta.label}
                    </p>
                    <p className="text-sm font-bold mt-0.5">{a.title}</p>
                    {a.kind === 'simulado' && a.correctCount !== null && a.correctCount !== undefined && (
                      <p className="text-xs font-mono-tabular font-bold mt-1">
                        Acertos: {a.correctCount}
                        {a.totalQuestions ? ` / ${a.totalQuestions}` : ' questões'}
                      </p>
                    )}
                    {a.score !== null && a.score !== undefined && (
                      <p className="text-xs font-mono-tabular font-bold mt-1">Nota: {a.score}</p>
                    )}
                  </div>
                );
              })}
            </>
          );
        }}
      />

      {/* Marcadores: Simulado, Redação e Prova (data sincronizada com o calendário!) */}
      <section className="editorial-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-bold">Simulados, Redações &amp; Provas</h2>
            <p className="text-xs font-medium text-[var(--ink-muted)] mt-0.5">
              Clique em uma data no calendário acima e a data do marcador abaixo muda automaticamente.
            </p>
          </div>
          <span className="rounded-full border border-[var(--cartoon-border)] bg-[var(--study-soft)] px-3 py-1 text-xs font-mono-tabular font-bold text-[var(--study-ink)]">
            Data selecionada: {new Date(`${assessDate}T12:00:00`).toLocaleDateString('pt-BR')}
          </span>
        </div>

        <form onSubmit={handleAddAssessment} className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-3 grid grid-cols-3 gap-1.5">
            {(['simulado', 'redacao', 'prova'] as const).map((k) => {
              const meta = ASSESSMENT_META[k];
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setAssessKind(k)}
                  className={`h-10 rounded-xl border-2 text-xs font-extrabold transition-all ${
                    assessKind === k
                      ? `border-[var(--cartoon-border)] ${meta.bg} ${meta.ink}`
                      : 'border-[var(--line)] text-[var(--ink-muted)]'
                  }`}
                >
                  {meta.label}
                </button>
              );
            })}
          </div>

          <input
            required
            value={assessTitle}
            onChange={(e) => setAssessTitle(e.target.value)}
            placeholder={
              assessKind === 'simulado'
                ? 'Nome do simulado (ex.: ENEM #05)'
                : assessKind === 'redacao'
                  ? 'Tema da redação'
                  : 'Nome da prova (ex.: Física II)'
            }
            className="h-10 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--bg)] px-3 text-sm font-semibold md:col-span-4"
          />

          <input
            type="date"
            required
            value={assessDate}
            onChange={(e) => setAssessDate(e.target.value)}
            aria-label="Data do marcador"
            className="h-10 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--bg)] px-3 text-sm font-mono-tabular md:col-span-2"
          />

          {assessKind === 'simulado' ? (
            <div className="grid grid-cols-2 gap-2 md:col-span-2">
              <input
                type="number"
                required
                min={0}
                value={assessCorrect}
                onChange={(e) => setAssessCorrect(e.target.value)}
                placeholder="Acertos"
                className="h-10 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--bg)] px-2.5 text-sm font-mono-tabular font-bold"
              />
              <input
                type="number"
                min={1}
                value={assessTotal}
                onChange={(e) => setAssessTotal(e.target.value)}
                placeholder="Total"
                className="h-10 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--bg)] px-2.5 text-sm font-mono-tabular"
              />
            </div>
          ) : (
            <input
              type="number"
              step="0.1"
              min={0}
              required={assessKind === 'redacao'}
              value={assessScore}
              onChange={(e) => setAssessScore(e.target.value)}
              placeholder={assessKind === 'redacao' ? 'Nota obtida' : 'Nota (opcional)'}
              className="h-10 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--bg)] px-3 text-sm font-mono-tabular font-bold md:col-span-2"
            />
          )}

          <Button type="submit" variant="study" className="md:col-span-1 h-10 px-3">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span className="md:hidden">Adicionar</span>
          </Button>
        </form>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {sortedAssessments.map((a) => {
            const meta = ASSESSMENT_META[a.kind];
            const Icon = meta.icon;
            const isFuture = a.assessmentDate > todayIso;

            return (
              <article
                key={a.id}
                className={`rounded-2xl border-2 border-[var(--cartoon-border)] ${meta.bg} p-4 flex flex-col justify-between gap-2`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider ${meta.ink}`}>
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {meta.label}
                    {a.kind === 'prova' && (
                      <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-[10px]">
                        {isFuture ? 'Agendada' : 'Realizada'}
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => onChangeAssessments(assessments.filter((x) => x.id !== a.id))}
                    aria-label={`Excluir ${a.title}`}
                    className="text-[var(--ink-muted)] hover:text-[var(--danger)]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div>
                  <h3 className="font-display text-lg font-bold">{a.title}</h3>
                  <p className="text-xs font-mono-tabular font-semibold text-[var(--ink-muted)] mt-0.5">
                    {new Date(`${a.assessmentDate}T12:00:00`).toLocaleDateString('pt-BR')}
                  </p>
                </div>

                <div className="text-sm font-mono-tabular font-bold">
                  {a.kind === 'simulado' && a.correctCount !== null && a.correctCount !== undefined && (
                    <span>
                      {a.correctCount}
                      {a.totalQuestions ? ` / ${a.totalQuestions}` : ''} acertos
                    </span>
                  )}
                  {a.score !== null && a.score !== undefined && <span>Nota: {a.score}</span>}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-12">
        <section className="editorial-card p-5 sm:p-6 lg:col-span-7 space-y-5">
          <div>
            <h2 className="font-display text-2xl font-bold">Matérias por dia</h2>
            <p className="text-xs font-medium text-[var(--ink-muted)] mt-0.5">
              Conclua uma matéria para acender a chama amarela de estudo.
            </p>
          </div>

          <form onSubmit={handleAddSession} className="space-y-2.5">
            <div className="grid gap-2.5 sm:grid-cols-12">
              <input
                required
                value={sessSubject}
                onChange={(e) => setSessSubject(e.target.value)}
                placeholder="Matéria ou tópico"
                className="h-10 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-3 text-sm font-semibold sm:col-span-5"
              />
              <input
                type="date"
                value={sessDate}
                onChange={(e) => setSessDate(e.target.value)}
                className="h-10 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-3 text-sm sm:col-span-3"
              />
              <input
                type="number"
                min={5}
                value={sessDuration}
                onChange={(e) => setSessDuration(e.target.value)}
                placeholder="Min"
                className="h-10 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-3 text-sm font-mono-tabular font-bold sm:col-span-2"
              />
              <Button type="submit" variant="study" className="sm:col-span-2 h-10">
                <Plus className="h-4 w-4" aria-hidden="true" /> Add
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[var(--ink-muted)]">
              <span>Cor da matéria no calendário:</span>
              {SUBJECT_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setSessColor(c.hex)}
                  aria-label={`Cor ${c.label}`}
                  className={`h-6 w-6 rounded-full border-2 transition-transform ${
                    sessColor.toLowerCase() === c.hex.toLowerCase()
                      ? 'border-[var(--cartoon-border)] scale-115'
                      : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
              <input
                type="color"
                value={sessColor}
                onChange={(e) => setSessColor(e.target.value)}
                aria-label="Cor personalizada da matéria"
                className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
              />
            </div>
          </form>

          <ul className="space-y-2.5">
            {sortedSessions.map((s) => (
              <li
                key={s.id}
                className={`flex items-center justify-between gap-3 rounded-2xl border-2 p-3.5 transition-colors ${
                  s.completed
                    ? 'border-[var(--cartoon-border)] bg-[var(--study-soft)]'
                    : 'border-[var(--line)] bg-[var(--bg)]/70'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleSession(s.id)}
                  className="flex items-center gap-3 text-left shrink-0"
                  aria-label={`Alternar conclusão de ${s.subject}`}
                >
                  {s.completed ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--study-ink)]" aria-hidden="true" />
                  ) : (
                    <Circle className="h-5 w-5 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => openSubjectControl(s.id)}
                  className="flex-1 text-left min-w-0 group"
                >
                  <p className={`text-sm font-bold truncate group-hover:underline ${s.completed ? 'line-through opacity-75' : ''}`}>
                    {s.subject}
                  </p>
                  <p className="text-xs text-[var(--ink-muted)] font-mono-tabular font-semibold">
                    {new Date(`${s.sessionDate}T12:00:00`).toLocaleDateString('pt-BR')} · {s.durationMinutes} min
                    {typeof s.questionsSolved === 'number' ? ` · ${s.questionsSolved} questões` : ''}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeSessions(sessions.filter((x) => x.id !== s.id))}
                  aria-label="Excluir sessão"
                  className="text-[var(--ink-muted)] hover:text-[var(--danger)]"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="editorial-card p-5 sm:p-6 lg:col-span-5 space-y-5">
          <div>
            <h2 className="font-display text-2xl font-bold">Rotina diária fixa</h2>
            <p className="text-xs font-medium text-[var(--ink-muted)] mt-0.5">
              Horários e matérias recorrentes da sua semana.
            </p>
          </div>

          <form onSubmit={handleAddSchedule} className="space-y-2.5">
            <input
              required
              value={schedSubject}
              onChange={(e) => setSchedSubject(e.target.value)}
              placeholder="Nome da matéria"
              className="h-10 w-full rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--bg)] px-3 text-sm font-semibold"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={schedDay}
                onChange={(e) => setSchedDay(Number(e.target.value))}
                className="h-10 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--bg)] px-2 text-sm font-semibold"
              >
                {WEEKDAYS.map((d, idx) => (
                  <option key={d} value={idx}>
                    {d}
                  </option>
                ))}
              </select>
              <input
                type="time"
                value={schedStart}
                onChange={(e) => setSchedStart(e.target.value)}
                className="h-10 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--bg)] px-2 text-sm font-mono-tabular"
              />
              <input
                type="time"
                value={schedEnd}
                onChange={(e) => setSchedEnd(e.target.value)}
                className="h-10 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--bg)] px-2 text-sm font-mono-tabular"
              />
            </div>
            <Button type="submit" variant="secondary" className="w-full h-10">
              <Plus className="h-4 w-4" aria-hidden="true" /> Adicionar horário
            </Button>
          </form>

          <ul className="space-y-2">
            {[...schedules]
              .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime))
              .map((sc) => (
                <li
                  key={sc.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border-2 border-[var(--line)] bg-[var(--bg)]/70 px-3.5 py-2.5"
                >
                  <div>
                    <p className="text-sm font-bold">{sc.subject}</p>
                    <p className="flex items-center gap-1.5 text-xs text-[var(--ink-muted)] font-mono-tabular font-semibold">
                      <Clock className="h-3 w-3" aria-hidden="true" /> {WEEKDAYS[sc.dayOfWeek]} · {sc.startTime}–{sc.endTime}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onChangeSchedules(schedules.filter((x) => x.id !== sc.id))}
                    aria-label="Remover horário"
                    className="text-[var(--ink-muted)] hover:text-[var(--danger)]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
          </ul>
        </section>
      </div>
        </>
      )}
    </div>
  );
}
