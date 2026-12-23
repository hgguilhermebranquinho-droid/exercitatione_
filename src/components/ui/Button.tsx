import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'workout' | 'study' | 'finance' | 'danger' | 'reading';
type Size = 'sm' | 'md';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

const variantClasses: Record<Variant, string> = {
  primary:
    'bg-[var(--ink)] text-[var(--bg)] border-2 border-[var(--cartoon-border)] shadow-[0_3px_0_var(--cartoon-shadow)] hover:opacity-95',
  secondary:
    'bg-[var(--surface)] text-[var(--ink)] border-2 border-[var(--cartoon-border)] shadow-[0_3px_0_var(--cartoon-shadow)] hover:bg-[var(--surface-muted)]',
  ghost:
    'bg-transparent text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-muted)] border-2 border-transparent',
  workout:
    'bg-[var(--workout-pastel)] text-[var(--workout-ink)] border-2 border-[var(--cartoon-border)] shadow-[0_3px_0_var(--cartoon-shadow)] hover:brightness-95',
  study:
    'bg-[var(--study-pastel)] text-[var(--study-ink)] border-2 border-[var(--cartoon-border)] shadow-[0_3px_0_var(--cartoon-shadow)] hover:brightness-95',
  finance:
    'bg-[var(--finance-pastel)] text-[var(--finance-ink)] border-2 border-[var(--cartoon-border)] shadow-[0_3px_0_var(--cartoon-shadow)] hover:brightness-95',
  reading:
    'bg-[var(--reading-pastel)] text-[var(--reading-ink)] border-2 border-[var(--cartoon-border)] shadow-[0_3px_0_var(--cartoon-shadow)] hover:brightness-95',
  danger:
    'bg-[var(--danger-soft)] text-[var(--danger)] border-2 border-[var(--danger)]/40 hover:brightness-95',
};

const sizeClasses: Record<Size, string> = {
  sm: 'h-9 px-3 text-xs rounded-xl gap-1.5',
  md: 'h-11 px-4 text-sm rounded-2xl gap-2',
};

export function Button({ variant = 'secondary', size = 'md', className = '', ...props }: ButtonProps) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center font-bold transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed active:translate-y-[2px] ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
    />
  );
}
