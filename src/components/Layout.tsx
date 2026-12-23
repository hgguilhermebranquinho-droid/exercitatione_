import {
  BookOpen,
  CalendarDays,
  Dumbbell,
  GraduationCap,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
  Wallet,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { StreakResult, TabId } from '../types/domain';
import { CartoonBrandLogo, getTabWallpaper } from './CartoonArt';
import { FlameBadges } from './FlameBadges';

interface LayoutProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  streaks: StreakResult;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  isSupabaseMode: boolean;
  userName: string;
  userEmail?: string;
  onSignOut: () => void;
  children: ReactNode;
}

const NAV_ITEMS: { id: TabId; label: string; short: string; icon: typeof CalendarDays; activeBg: string }[] = [
  { id: 'dashboard', label: 'Visão Geral', short: 'Início', icon: CalendarDays, activeBg: 'bg-[#FDE68A] text-[#1D2129]' },
  { id: 'leitura', label: 'Leitura & Mangás', short: 'Leitura', icon: BookOpen, activeBg: 'bg-[#FAF6F2] text-[#231F1D]' },
  { id: 'estudos', label: 'Estudos', short: 'Estudos', icon: GraduationCap, activeBg: 'bg-white text-[#2F4C9E]' },
  { id: 'treino', label: 'Treino', short: 'Treino', icon: Dumbbell, activeBg: 'bg-[#5E6478] text-white' },
  { id: 'financas', label: 'Finanças', short: 'Finanças', icon: Wallet, activeBg: 'bg-[#164A2C] text-white' },
];

export function Layout({
  activeTab,
  onSelectTab,
  streaks,
  theme,
  onToggleTheme,
  isSupabaseMode,
  userName,
  userEmail,
  onSignOut,
  children,
}: LayoutProps) {
  const wallpaper = getTabWallpaper(activeTab);

  return (
    <div
      data-tab={activeTab}
      className="relative min-h-screen flex flex-col lg:flex-row transition-colors duration-300"
      style={{
        backgroundColor: 'var(--bg)',
        backgroundImage: wallpaper,
        backgroundRepeat: 'repeat',
        backgroundSize: '360px 360px',
      }}
    >
      {/* Camada translúcida atrás do conteúdo para manter legibilidade sobre os padrões */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{ backgroundColor: 'var(--tab-scrim)' }}
      />

      {/* Sidebar — Desktop */}
      <aside className="relative z-10 hidden lg:flex lg:w-72 lg:shrink-0 lg:flex-col lg:justify-between border-r-2 border-[var(--cartoon-border)] bg-[var(--surface)] backdrop-blur-md px-5 py-7 sticky top-0 h-screen">
        <div>
          <div className="mb-8 flex items-center gap-3 px-1">
            <CartoonBrandLogo className="h-11 w-11 shrink-0" />
            <div>
              <span className="font-display text-2xl font-bold tracking-tight leading-none block text-[var(--ink)]">
                exercitatione
              </span>
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                Rotina Integrada
              </span>
            </div>
          </div>

          <nav className="space-y-2" aria-label="Navegação principal">
            {NAV_ITEMS.map(({ id, label, icon: Icon, activeBg }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectTab(id)}
                  className={`w-full flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold transition-all ${
                    active
                      ? `${activeBg} border-2 border-[var(--cartoon-border)] shadow-[0_3px_0_var(--cartoon-shadow)]`
                      : 'border-2 border-transparent text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-7 rounded-3xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] p-4 shadow-[0_4px_0_var(--cartoon-shadow)]">
            <p className="mb-2.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
              Chamas diárias
            </p>
            <div className="flex flex-col gap-2">
              <FlameBadges streaks={streaks} />
            </div>
            <p className="mt-2.5 text-[11px] font-medium leading-relaxed text-[var(--ink-muted)]">
              Dia de descanso preserva sua chama azul de treino.
            </p>
          </div>
        </div>

        <div className="space-y-3 border-t-2 border-[var(--line)] pt-4">
          <div className="flex items-center gap-2 px-2 text-xs font-semibold text-[var(--ink-muted)]">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{isSupabaseMode ? 'Supabase RLS ativo' : 'Conta isolada protegida'}</span>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-[var(--line)] bg-[var(--surface-muted)] px-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[var(--ink)]">{userName}</p>
              {userEmail && <p className="truncate text-[11px] text-[var(--ink-muted)]">{userEmail}</p>}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label="Alternar tema claro/escuro"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--ink-muted)] hover:bg-[var(--surface)] hover:text-[var(--ink)]"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
              </button>
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Sair da conta"
                title="Sair da conta"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--ink-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Topbar compacta — Mobile/Tablet */}
      <header className="relative z-30 sticky top-0 flex items-center justify-between border-b-2 border-[var(--cartoon-border)] bg-[var(--surface)] px-4 py-3 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-2">
          <CartoonBrandLogo className="h-8 w-8" />
          <span className="font-display text-xl font-bold tracking-tight text-[var(--ink)]">exercitatione</span>
        </div>
        <div className="flex items-center gap-1.5">
          <FlameBadges streaks={streaks} compact />
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Alternar tema"
            className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] text-[var(--ink)]"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
          </button>
          <button
            type="button"
            onClick={onSignOut}
            aria-label="Sair da conta"
            className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[var(--cartoon-border)] bg-[var(--danger-soft)] text-[var(--danger)]"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Conteúdo principal */}
      <main className="relative z-10 flex-1 px-4 pt-6 pb-28 sm:px-6 lg:px-10 lg:py-9 max-w-[1280px] w-full mx-auto">
        {children}
      </main>

      {/* Navegação inferior — Mobile */}
      <nav
        aria-label="Navegação mobile"
        className="fixed bottom-0 inset-x-0 z-30 grid grid-cols-5 border-t-2 border-[var(--cartoon-border)] bg-[var(--surface)] px-2 pb-[env(safe-area-inset-bottom)] pt-1.5 backdrop-blur-md lg:hidden"
      >
        {NAV_ITEMS.map(({ id, short, icon: Icon, activeBg }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              className={`flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-bold transition-colors ${
                active ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)]'
              }`}
            >
              <span
                className={`flex h-8 w-11 items-center justify-center rounded-full transition-all ${
                  active ? `${activeBg} border-2 border-[var(--cartoon-border)]` : ''
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>{short}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
