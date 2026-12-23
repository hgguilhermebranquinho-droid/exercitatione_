import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { AppState, AuthUser, CalendarColors, TabId } from './types/domain';
import { isSupabaseConfigured } from './lib/supabase';
import { buildDemoState, buildEmptyState, resolveCalendarColors } from './lib/demoData';
import { fetchAuthenticatedUser, fetchUserState, logoutSession, saveUserState } from './lib/repository';
import { calculateStreaks, toIsoDate } from './lib/streaks';
import { showLocalNotification } from './lib/pwa';
import { AuthScreen } from './components/AuthScreen';
import { Layout } from './components/Layout';
import { StudyReminderBanner } from './components/StudyReminderBanner';
import { DashboardView } from './views/DashboardView';
import { ReadingView } from './views/ReadingView';
import { StudyView } from './views/StudyView';
import { WorkoutView } from './views/WorkoutView';
import { FinanceView } from './views/FinanceView';

const THEME_KEY = 'cadencia_theme';

export function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    return 'light';
  });

  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [state, setState] = useState<AppState>(() => buildEmptyState());
  const [stateLoaded, setStateLoaded] = useState(false);
  const [reminderDismissed, setReminderDismissed] = useState(false);
  const skipNextSave = useRef(true);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  // Verifica sessão autenticada ao carregar
  useEffect(() => {
    let cancelled = false;
    fetchAuthenticatedUser()
      .then((user) => {
        if (!cancelled) setAuthUser(user);
      })
      .finally(() => {
        if (!cancelled) setCheckingAuth(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Carrega dados isolados exclusivamente para o usuário autenticado
  useEffect(() => {
    if (!authUser) {
      setState(buildEmptyState());
      setStateLoaded(false);
      skipNextSave.current = true;
      return;
    }

    let cancelled = false;
    setStateLoaded(false);
    fetchUserState(authUser.displayName)
      .then((remoteState) => {
        if (!cancelled) {
          skipNextSave.current = true;
          setState(remoteState);
          setStateLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          skipNextSave.current = true;
          setState(buildEmptyState(authUser.displayName));
          setStateLoaded(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authUser]);

  // Persiste alterações no backend/Supabase vinculadas apenas ao usuário autenticado
  useEffect(() => {
    if (!authUser || !stateLoaded) return;
    if (skipNextSave.current) {
      skipNextSave.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      void saveUserState(state);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [state, authUser, stateLoaded]);

  const todayIso = toIsoDate();
  const streaks = useMemo(
    () => calculateStreaks(state.workouts, state.studySessions, todayIso),
    [state.workouts, state.studySessions, todayIso]
  );

  const todayStudySessions = useMemo(
    () => state.studySessions.filter((s) => s.sessionDate === todayIso),
    [state.studySessions, todayIso]
  );

  useEffect(() => {
    const pending = todayStudySessions.filter((s) => !s.completed);
    if (pending.length > 0 && authUser) {
      const shownKey = `cadencia_reminded_${authUser.id}_${todayIso}`;
      if (!sessionStorage.getItem(shownKey)) {
        sessionStorage.setItem(shownKey, '1');
        showLocalNotification(
          'exercitatione — Matéria de hoje',
          pending.map((p) => p.subject).join(' · ')
        );
      }
    }
  }, [todayStudySessions, authUser, todayIso]);

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="editorial-card px-6 py-4 text-sm font-bold text-[var(--ink-muted)]">
          Carregando sua conta…
        </div>
      </div>
    );
  }

  if (!authUser) {
    return (
      <AuthScreen
        onAuthenticated={(user) => {
          setAuthUser(user);
          setActiveTab('dashboard');
          setReminderDismissed(false);
        }}
      />
    );
  }

  const handleSignOut = async () => {
    await logoutSession();
    setAuthUser(null);
    setState(buildEmptyState());
    setStateLoaded(false);
  };

  const updateCalendarColor = (key: keyof CalendarColors, hex: string) => {
    setState((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        calendarColors: {
          ...resolveCalendarColors(prev.preferences.calendarColors),
          [key]: hex,
        },
      },
    }));
  };

  return (
    <Layout
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      streaks={streaks}
      theme={theme}
      onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
      isSupabaseMode={isSupabaseConfigured}
      userName={state.preferences.displayName || authUser.displayName}
      userEmail={authUser.email}
      onSignOut={handleSignOut}
    >
      {!reminderDismissed && activeTab !== 'estudos' && (
        <StudyReminderBanner
          todaySessions={todayStudySessions}
          onGoToStudy={() => setActiveTab('estudos')}
          onDismiss={() => setReminderDismissed(true)}
        />
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18 }}
        >
          {activeTab === 'dashboard' && (
            <DashboardView
              state={state}
              streaks={streaks}
              onNavigate={setActiveTab}
              onChangeCalendarColor={updateCalendarColor}
              onChangeWeeklyActivities={(weeklyActivities) =>
                setState((prev) => ({ ...prev, weeklyActivities }))
              }
              onLoadStarterData={() =>
                setState(buildDemoState(state.preferences.displayName || authUser.displayName))
              }
            />
          )}

          {activeTab === 'leitura' && (
            <ReadingView
              items={state.readingItems}
              userId={authUser.id}
              onChange={(readingItems) => setState((prev) => ({ ...prev, readingItems }))}
            />
          )}

          {activeTab === 'estudos' && (
            <StudyView
              schedules={state.studySchedules}
              sessions={state.studySessions}
              assessments={state.studyAssessments}
              streaks={streaks}
              calendarColors={state.preferences.calendarColors}
              onChangeCalendarColor={updateCalendarColor}
              onChangeSchedules={(studySchedules) =>
                setState((prev) => ({ ...prev, studySchedules }))
              }
              onChangeSessions={(studySessions) =>
                setState((prev) => ({ ...prev, studySessions }))
              }
              onChangeAssessments={(studyAssessments) =>
                setState((prev) => ({ ...prev, studyAssessments }))
              }
            />
          )}

          {activeTab === 'treino' && (
            <WorkoutView
              workouts={state.workouts}
              runningLogs={state.runningLogs}
              defaultRestSeconds={state.preferences.defaultRestSeconds}
              streaks={streaks}
              calendarColors={state.preferences.calendarColors}
              onChangeCalendarColor={updateCalendarColor}
              onChangeWorkouts={(workouts) => setState((prev) => ({ ...prev, workouts }))}
              onChangeRunningLogs={(runningLogs) => setState((prev) => ({ ...prev, runningLogs }))}
              onChangeDefaultRest={(defaultRestSeconds) =>
                setState((prev) => ({
                  ...prev,
                  preferences: { ...prev.preferences, defaultRestSeconds },
                }))
              }
            />
          )}

          {activeTab === 'financas' && (
            <FinanceView
              transactions={state.transactions}
              fixedCosts={state.fixedCosts}
              calendarColors={state.preferences.calendarColors}
              onChangeCalendarColor={updateCalendarColor}
              onChangeTransactions={(transactions) =>
                setState((prev) => ({ ...prev, transactions }))
              }
              onChangeFixedCosts={(fixedCosts) =>
                setState((prev) => ({ ...prev, fixedCosts }))
              }
            />
          )}
        </motion.div>
      </AnimatePresence>
    </Layout>
  );
}
