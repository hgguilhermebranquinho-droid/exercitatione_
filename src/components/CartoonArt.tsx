import type { SVGProps } from 'react';
import type { TabId } from '../types/domain';

type IconProps = SVGProps<SVGSVGElement>;

/* ============================================================================
   PERSONAGENS E LOGO COM IMAGENS TRANSPARENTES EM public/characters/
   ============================================================================ */

export function CartoonWorkoutFlame({ lit = true, className = 'w-6 h-6', ...props }: IconProps & { lit?: boolean }) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true" {...props}>
      <path
        d="M18 4C22.5 9.2 27 14 27 20.5C27 26.2 22.8 31 18 31C13.2 31 9 26.2 9 20.5C9 16.2 11.4 12.6 13.8 10C14.3 13 16 14.3 16.4 14.3C16.7 10.2 16.8 7.2 18 4Z"
        fill={lit ? '#60A5FA' : '#E2E8F0'}
        stroke="#2A2438"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M18 16C20.3 18.6 22 21 22 23.6C22 26 20.2 28 18 28C15.8 28 14 26 14 23.6C14 21.8 15 20.3 16 19.1C16.4 20.6 17.2 21.1 17.4 21.1C17.6 19.2 17.6 17.8 18 16Z"
        fill={lit ? '#DBEAFE' : '#F8FAFC'}
      />
      {lit && (
        <>
          <circle cx="15.7" cy="23.2" r="1.1" fill="#2A2438" />
          <circle cx="20.3" cy="23.2" r="1.1" fill="#2A2438" />
          <path d="M16.6 25.4C17.4 26.2 18.6 26.2 19.4 25.4" stroke="#2A2438" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

export function CartoonStudyFlame({ lit = true, className = 'w-6 h-6', ...props }: IconProps & { lit?: boolean }) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true" {...props}>
      <path
        d="M18 4.5L21.6 12.6L30.2 13.7L23.8 19.6L25.5 28.2L18 24L10.5 28.2L12.2 19.6L5.8 13.7L14.4 12.6L18 4.5Z"
        fill={lit ? '#FCD34D' : '#E2E8F0'}
        stroke="#2A2438"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="18.2" r="4.8" fill={lit ? '#FEF3C7' : '#F8FAFC'} />
      {lit && (
        <>
          <circle cx="16.2" cy="17.8" r="1" fill="#2A2438" />
          <circle cx="19.8" cy="17.8" r="1" fill="#2A2438" />
          <path d="M16.8 20C17.5 20.6 18.5 20.6 19.2 20" stroke="#2A2438" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

export function CartoonBrandLogo({ className = 'w-10 h-10', ...props }: IconProps) {
  return (
    <div
      className={`inline-flex items-center justify-center overflow-hidden rounded-2xl border-2 border-[#2A2438] bg-[#DBEAFE] p-0.5 shadow-[0_2px_0_var(--cartoon-shadow)] ${className}`}
      aria-hidden="true"
    >
      <img
        src="/characters/sotam-lego.png"
        alt="Logo exercitatione"
        className="h-full w-full object-contain scale-105"
      />
      <svg viewBox="0 0 1 1" className="hidden" {...props} />
    </div>
  );
}

export function CartoonDumbbell({ className = 'w-7 h-7', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true" {...props}>
      <rect x="5" y="10" width="5" height="16" rx="2.5" fill="#93C5FD" stroke="#2A2438" strokeWidth="2.2" />
      <rect x="26" y="10" width="5" height="16" rx="2.5" fill="#93C5FD" stroke="#2A2438" strokeWidth="2.2" />
      <rect x="10" y="13" width="3.5" height="10" rx="1.5" fill="#DBEAFE" stroke="#2A2438" strokeWidth="2" />
      <rect x="22.5" y="13" width="3.5" height="10" rx="1.5" fill="#DBEAFE" stroke="#2A2438" strokeWidth="2" />
      <path d="M13.5 18H22.5" stroke="#2A2438" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

export function CartoonBook({ className = 'w-7 h-7', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true" {...props}>
      <rect x="7" y="6" width="22" height="24" rx="4" fill="#DDD6FE" stroke="#2A2438" strokeWidth="2.2" />
      <path d="M12 6V30" stroke="#2A2438" strokeWidth="2.2" />
      <rect x="15.5" y="11" width="9" height="4.5" rx="1.5" fill="#FFFFFF" stroke="#2A2438" strokeWidth="1.8" />
    </svg>
  );
}

/* Personagem Finanças: Tio Patinhas (recorte transparente) */
export function CartoonMoneyDuck({ className = 'w-20 h-20' }: { className?: string }) {
  return (
    <img
      src="/characters/tio-patinhas.png"
      alt="Tio Patinhas"
      className={`object-contain drop-shadow-[0_4px_4px_rgba(0,0,0,0.22)] select-none ${className}`}
      aria-hidden="true"
    />
  );
}

/* Personagem Treino: Tom musculoso (recorte transparente) */
export function CartoonWorkoutBear({ className = 'w-20 h-20' }: { className?: string }) {
  return (
    <img
      src="/characters/tom.png"
      alt="Tom Treino"
      className={`object-contain drop-shadow-[0_4px_4px_rgba(0,0,0,0.28)] select-none ${className}`}
      aria-hidden="true"
    />
  );
}

/* Personagem Estudos: Pikachu de óculos (recorte transparente) */
export function CartoonCuriousOwl({ className = 'w-20 h-20' }: { className?: string }) {
  return (
    <img
      src="/characters/pikachu.png"
      alt="Pikachu Estudos"
      className={`object-contain drop-shadow-[0_4px_4px_rgba(0,0,0,0.24)] select-none ${className}`}
      aria-hidden="true"
    />
  );
}

/* Personagem Literatura/Leitura: Mickey lendo (recorte transparente, sem Minnie) */
export function CartoonMangaCat({ className = 'w-20 h-20' }: { className?: string }) {
  return (
    <img
      src="/characters/mickey.png"
      alt="Mickey Leitura"
      className={`object-contain drop-shadow-[0_4px_4px_rgba(0,0,0,0.28)] select-none ${className}`}
      aria-hidden="true"
    />
  );
}

/* Personagem Dashboard: Sol / Nuvem Planner Cartoon */
export function CartoonDashboardBuddy({ className = 'w-20 h-20', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 96 96" fill="none" className={className} aria-hidden="true" {...props}>
      <circle cx="64" cy="30" r="14" fill="#FDE68A" stroke="#2A2438" strokeWidth="2.4" />
      <path d="M64 10V13M64 47V50M84 30H81M47 30H44M78 16L76 18M52 42L50 44" stroke="#F59E0B" strokeWidth="2.4" strokeLinecap="round" />
      <path
        d="M24 68C17 68 12 63 12 56C12 50 16.5 45 22.5 44.5C24.5 35.5 32.5 29 42 29C53 29 62 37.5 62.5 48.5C68 49.5 72 54 72 59.5C72 64.5 68 68 62.5 68H24Z"
        fill="#E0EEFF"
        stroke="#2A2438"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <circle cx="35" cy="52" r="2.3" fill="#2A2438" />
      <circle cx="49" cy="52" r="2.3" fill="#2A2438" />
      <path d="M38 57C40.5 60 43.5 60 46 57" stroke="#2A2438" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

/* ============================================================================
   PAPÉIS DE PAREDE ENVIADOS PELO USUÁRIO (padrão contínuo repetível por aba)
   ============================================================================ */

const WALLPAPERS: Record<TabId, string> = {
  dashboard: 'url("/wallpapers/dashboard.jpg")',
  leitura: 'url("/wallpapers/leitura.jpg")',
  estudos: 'url("/wallpapers/estudos.jpg")',
  treino: 'url("/wallpapers/treino.jpg")',
  financas: 'url("/wallpapers/financas.jpg")',
};

export function getTabWallpaper(tab: TabId): string {
  return WALLPAPERS[tab];
}

export const TAB_HERO_META: Record<
  TabId,
  { bgClass: string; badgeClass: string; title: string; subtitle: string }
> = {
  dashboard: {
    bgClass: 'bg-[#1D2129]/90 text-[#F8FAFC]',
    badgeClass: 'bg-[#FDE68A] text-[#1D2129]',
    title: 'Central do Dia',
    subtitle: 'Azul marinho & estrelas — tudo organizado em um calendário colorido.',
  },
  leitura: {
    bgClass: 'bg-[#231F1D]/92 text-[#FAF6F2]',
    badgeClass: 'bg-[#FAF6F2] text-[#231F1D]',
    title: 'Clube do Mangá & Leitura',
    subtitle: 'Marrom escuro & traços brancos — guarde páginas, links, prints e notas.',
  },
  estudos: {
    bgClass: 'bg-[#243E8A]/92 text-white',
    badgeClass: 'bg-white text-[#2F4C9E]',
    title: 'Laboratório da Curiosidade',
    subtitle: 'Azul royal & branco — matérias, simulados, redações e datas de provas.',
  },
  treino: {
    bgClass: 'bg-[#282B36]/92 text-[#F1F5F9]',
    badgeClass: 'bg-[#5E6478] text-white',
    title: 'Arena de Treino',
    subtitle: 'Charcoal & cinza-azulado — rotina estilo Henvy e registro de corrida.',
  },
  financas: {
    bgClass: 'bg-white/95 text-[#123320]',
    badgeClass: 'bg-[#164A2C] text-white',
    title: 'Cofre do Tio Patinhas',
    subtitle: 'Verde-escuro sobre branco — entradas, saídas e custos fixos do mês.',
  },
};
