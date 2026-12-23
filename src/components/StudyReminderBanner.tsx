import { Bell, X } from 'lucide-react';
import { Button } from './ui/Button';
import type { StudySession } from '../types/domain';

interface StudyReminderBannerProps {
  todaySessions: StudySession[];
  onGoToStudy: () => void;
  onDismiss: () => void;
}

export function StudyReminderBanner({ todaySessions, onGoToStudy, onDismiss }: StudyReminderBannerProps) {
  const pending = todaySessions.filter((s) => !s.completed);
  if (pending.length === 0) return null;

  const names = pending.map((s) => s.subject).join(' · ');

  return (
    <div className="mb-6 flex flex-col gap-3 rounded-3xl border-2 border-[var(--cartoon-border)] bg-[var(--study-soft)] px-4 py-3.5 shadow-[0_4px_0_var(--cartoon-shadow)] sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--study-pastel)] text-[var(--study-ink)]">
          <Bell className="h-4 w-4" aria-hidden="true" />
        </div>
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--study-ink)]">
            Lembrete diário de estudo
          </p>
          <p className="text-sm font-semibold text-[var(--ink)]">
            Matéria de hoje: <span>{names}</span>
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 self-end sm:self-center">
        <Button size="sm" variant="study" onClick={onGoToStudy}>
          Abrir rotina
        </Button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dispensar lembrete"
          className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--ink-muted)] hover:bg-black/5 hover:text-[var(--ink)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
