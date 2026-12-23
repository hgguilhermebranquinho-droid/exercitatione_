import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Plus,
  Repeat,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CalendarColors, FinanceTransaction, FixedCost, TransactionType } from '../types/domain';
import { resolveCalendarColors } from '../lib/demoData';
import { formatBRL } from '../lib/repository';
import { fixedCostSchema, sanitizeText, transactionFormSchema } from '../lib/security';
import { toIsoDate } from '../lib/streaks';
import { CartoonMoneyDuck, TAB_HERO_META } from '../components/CartoonArt';
import { DomainCalendar, type CalendarBadge, type CalendarHoverItem } from '../components/DomainCalendar';
import { Button } from '../components/ui/Button';

interface FinanceViewProps {
  transactions: FinanceTransaction[];
  fixedCosts: FixedCost[];
  calendarColors?: Partial<CalendarColors>;
  onChangeCalendarColor: (key: keyof CalendarColors, hex: string) => void;
  onChangeTransactions: (items: FinanceTransaction[]) => void;
  onChangeFixedCosts: (items: FixedCost[]) => void;
}

const CHART_COLORS = ['#F59E0B', '#FB923C', '#60A5FA', '#2DD4BF', '#A78BFA', '#94A3B8'];

function shiftMonthYm(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

export function FinanceView({
  transactions,
  fixedCosts,
  calendarColors,
  onChangeCalendarColor,
  onChangeTransactions,
  onChangeFixedCosts,
}: FinanceViewProps) {
  const today = toIsoDate();
  const colors = resolveCalendarColors(calendarColors);
  const [month, setMonth] = useState(today.slice(0, 7));

  const [txType, setTxType] = useState<TransactionType>('saida');
  const [txCat, setTxCat] = useState('Alimentação');
  const [txDesc, setTxDesc] = useState('');
  const [txVal, setTxVal] = useState('');
  const [txDate, setTxDate] = useState(today);
  const [txErr, setTxErr] = useState<string | null>(null);

  const [fcName, setFcName] = useState('');
  const [fcCat, setFcCat] = useState('Assinaturas');
  const [fcVal, setFcVal] = useState('');
  const [fcDue, setFcDue] = useState('10');

  const financeLegend = [
    { key: 'entrada', label: 'Entrada', colorKey: 'financeIncome', colorHex: colors.financeIncome, shape: 'circle' as const },
    { key: 'saida', label: 'Saída', colorKey: 'financeExpense', colorHex: colors.financeExpense, shape: 'square' as const },
  ];

  // Clicar numa data no calendário atualiza automaticamente o marcador de data do formulário
  const handleSelectCalendarDate = (iso: string) => {
    setTxDate(iso);
    setMonth(iso.slice(0, 7));
  };

  const monthTitle = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    return new Date(y, (m || 1) - 1, 1).toLocaleDateString('pt-BR', {
      month: 'long',
      year: 'numeric',
    });
  }, [month]);

  const monthlyTx = useMemo(
    () =>
      transactions
        .filter((t) => t.transactionDate.startsWith(month))
        .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate)),
    [transactions, month]
  );

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    const byCategory = new Map<string, number>();

    for (const tx of monthlyTx) {
      if (tx.type === 'entrada') {
        income += tx.amountCents;
      } else {
        expense += tx.amountCents;
        byCategory.set(tx.category, (byCategory.get(tx.category) ?? 0) + tx.amountCents);
      }
    }

    const categories = [...byCategory.entries()]
      .map(([name, cents]) => ({
        name,
        cents,
        reais: Number((cents / 100).toFixed(2)),
        pct: expense > 0 ? Math.round((cents / expense) * 100) : 0,
      }))
      .sort((a, b) => b.cents - a.cents);

    return { income, expense, balance: income - expense, categories };
  }, [monthlyTx]);

  const totalFixed = fixedCosts.filter((f) => f.active).reduce((acc, f) => acc + f.amountCents, 0);

  const handleAddTx = (e: FormEvent) => {
    e.preventDefault();
    setTxErr(null);
    const parsed = transactionFormSchema.safeParse({
      type: txType,
      category: txCat,
      description: txDesc,
      amountReais: Number(txVal.replace(',', '.')),
      transactionDate: txDate,
    });
    if (!parsed.success) {
      setTxErr(parsed.error.issues[0]?.message ?? 'Dados inválidos.');
      return;
    }
    onChangeTransactions([
      {
        id: `tx-${Date.now()}`,
        type: parsed.data.type,
        category: sanitizeText(parsed.data.category),
        description: sanitizeText(parsed.data.description),
        amountCents: Math.round(parsed.data.amountReais * 100),
        transactionDate: parsed.data.transactionDate,
      },
      ...transactions,
    ]);
    setTxDesc('');
    setTxVal('');
  };

  const handleAddFixed = (e: FormEvent) => {
    e.preventDefault();
    const parsed = fixedCostSchema.safeParse({
      name: fcName,
      category: fcCat,
      amountReais: Number(fcVal.replace(',', '.')),
      dueDay: Number(fcDue),
    });
    if (!parsed.success) return;
    onChangeFixedCosts([
      ...fixedCosts,
      {
        id: `fc-${Date.now()}`,
        name: sanitizeText(parsed.data.name),
        category: sanitizeText(parsed.data.category),
        amountCents: Math.round(parsed.data.amountReais * 100),
        dueDay: parsed.data.dueDay,
        active: true,
      },
    ]);
    setFcName('');
    setFcVal('');
  };

  const getDayFillColors = (iso: string): string[] => {
    const fills: string[] = [];
    if (transactions.some((t) => t.transactionDate === iso && t.type === 'entrada')) {
      fills.push(colors.financeIncome);
    }
    if (transactions.some((t) => t.transactionDate === iso && t.type === 'saida')) {
      fills.push(colors.financeExpense);
    }
    return fills;
  };

  const getBadgesForDate = (): CalendarBadge[] => [];

  const getDayHoverItems = (iso: string): CalendarHoverItem[] => {
    return transactions
      .filter((t) => t.transactionDate === iso)
      .map((t) => ({
        label: `${t.type === 'entrada' ? '+' : '-'}${formatBRL(t.amountCents)} · ${t.description}`,
        colorHex: t.type === 'entrada' ? colors.financeIncome : colors.financeExpense,
      }));
  };

  return (
    <div className="space-y-6">
      <header
        className={`editorial-card ${TAB_HERO_META.financas.bgClass} p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4`}
      >
        <div className="flex items-center gap-4">
          <CartoonMoneyDuck className="h-20 w-20 shrink-0" />
          <div>
            <span className={`inline-block rounded-full border border-[var(--cartoon-border)] px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider ${TAB_HERO_META.financas.badgeClass}`}>
              Aba 4 · {TAB_HERO_META.financas.title}
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight mt-1">
              Finanças pessoais
            </h1>
            <p className="text-xs sm:text-sm font-semibold text-[var(--ink-muted)] mt-0.5">
              {TAB_HERO_META.financas.subtitle}
            </p>
          </div>
        </div>

        {/* Navegação mensal com setas para cima e para baixo (sem precisar digitar) */}
        <div className="flex items-center gap-2 rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--surface)] px-3.5 py-2 shadow-[0_3px_0_var(--cartoon-shadow)]">
          <span className="font-display text-sm font-bold capitalize min-w-[140px]">{monthTitle}</span>
          <div className="inline-flex flex-col overflow-hidden rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--bg)]">
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonthYm(m, -1))}
              title="Mês anterior"
              aria-label="Mês anterior"
              className="flex h-4 w-7 items-center justify-center border-b border-[var(--line)] hover:bg-[var(--surface-muted)]"
            >
              <ChevronUp className="h-3 w-3" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonthYm(m, 1))}
              title="Próximo mês"
              aria-label="Próximo mês"
              className="flex h-4 w-7 items-center justify-center hover:bg-[var(--surface-muted)]"
            >
              <ChevronDown className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="editorial-card bg-[var(--success-soft)] p-5">
          <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--success)]">
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" /> Entradas
          </p>
          <p className="font-mono-tabular text-3xl font-bold mt-2">{formatBRL(summary.income)}</p>
        </div>
        <div className="editorial-card bg-[var(--danger-soft)] p-5">
          <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--danger)]">
            <ArrowDownRight className="h-4 w-4" aria-hidden="true" /> Saídas
          </p>
          <p className="font-mono-tabular text-3xl font-bold mt-2">{formatBRL(summary.expense)}</p>
        </div>
        <div className="editorial-card bg-[var(--finance-soft)] p-5">
          <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--finance-ink)]">
            <Wallet className="h-4 w-4" aria-hidden="true" /> Saldo do mês
          </p>
          <p className="font-mono-tabular text-3xl font-bold mt-2">{formatBRL(summary.balance)}</p>
        </div>
      </section>

      {/* Calendário exclusivo da aba Finanças sincronizado com o mês e com o formulário de lançamento */}
      <DomainCalendar
        title="Calendário de finanças (clique em um dia para preencher a data do lançamento abaixo)"
        legend={financeLegend}
        selectedDate={txDate}
        onSelectDate={handleSelectCalendarDate}
        visibleMonth={month}
        onChangeVisibleMonth={setMonth}
        highlightHex={colors.calendarHighlight}
        onChangeColor={(key, hex) => onChangeCalendarColor(key as keyof CalendarColors, hex)}
        getDayFillColors={getDayFillColors}
        getDayHoverItems={getDayHoverItems}
        getBadgesForDate={getBadgesForDate}
        renderDayDetails={(day) => {
          const dayTx = transactions.filter((t) => t.transactionDate === day);
          if (dayTx.length === 0) {
            return (
              <div className="rounded-2xl border-2 border-dashed border-[var(--line-strong)] p-6 text-center text-sm font-medium text-[var(--ink-muted)]">
                Nenhum lançamento financeiro neste dia. O formulário abaixo já está preenchido com esta data!
              </div>
            );
          }
          return dayTx.map((t) => (
            <div
              key={t.id}
              className={`rounded-2xl border-2 border-[var(--cartoon-border)] p-3 flex items-center justify-between gap-2 ${
                t.type === 'entrada' ? 'bg-[var(--success-soft)]' : 'bg-[var(--finance-soft)]'
              }`}
            >
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
                  {t.category}
                </p>
                <p className="text-sm font-bold truncate">{t.description}</p>
              </div>
              <span className="font-mono-tabular text-xs font-bold shrink-0">
                {t.type === 'entrada' ? '+' : '-'}
                {formatBRL(t.amountCents)}
              </span>
            </div>
          ));
        }}
      />

      <div className="grid gap-5 lg:grid-cols-12">
        <section className="editorial-card p-5 sm:p-6 lg:col-span-7 space-y-5">
          <h2 className="font-display text-2xl font-bold">Saídas por categoria</h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.categories} layout="vertical" margin={{ left: 16 }}>
                <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tick={{ fill: 'var(--ink-muted)', fontSize: 12 }} />
                <YAxis type="category" dataKey="name" width={95} tick={{ fill: 'var(--ink)', fontSize: 12 }} />
                <Tooltip
                  formatter={(v: number) => `R$ ${v.toFixed(2)}`}
                  contentStyle={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--cartoon-border)',
                    borderRadius: 16,
                  }}
                />
                <Bar dataKey="reais" name="Total" radius={[0, 10, 10, 0]}>
                  {summary.categories.map((cat, i) => (
                    <Cell key={cat.name} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="overflow-x-auto rounded-2xl border-2 border-[var(--cartoon-border)]">
            <table className="w-full text-sm">
              <thead className="bg-[var(--finance-soft)] text-left text-xs font-extrabold uppercase tracking-wider text-[var(--finance-ink)]">
                <tr>
                  <th className="px-4 py-2.5">Categoria</th>
                  <th className="px-4 py-2.5 text-right">Valor</th>
                  <th className="px-4 py-2.5 text-right">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {summary.categories.map((c) => (
                  <tr key={c.name}>
                    <td className="px-4 py-2.5 font-bold">{c.name}</td>
                    <td className="px-4 py-2.5 text-right font-mono-tabular">{formatBRL(c.cents)}</td>
                    <td className="px-4 py-2.5 text-right font-mono-tabular text-[var(--ink-muted)]">{c.pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="lg:col-span-5 space-y-5">
          <section className="editorial-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-bold">Novo lançamento</h2>
              <span className="rounded-full border border-[var(--cartoon-border)] bg-[var(--finance-soft)] px-2.5 py-0.5 text-[11px] font-mono-tabular font-bold text-[var(--finance-ink)]">
                {new Date(`${txDate}T12:00:00`).toLocaleDateString('pt-BR')}
              </span>
            </div>
            <form onSubmit={handleAddTx} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                {(['entrada', 'saida'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTxType(t)}
                    className={`h-10 rounded-xl border-2 text-xs font-extrabold uppercase tracking-wider ${
                      txType === t
                        ? t === 'entrada'
                          ? 'border-[var(--cartoon-border)] bg-[var(--success-soft)] text-[var(--success)]'
                          : 'border-[var(--cartoon-border)] bg-[var(--danger-soft)] text-[var(--danger)]'
                        : 'border-[var(--line)] text-[var(--ink-muted)]'
                    }`}
                  >
                    {t === 'entrada' ? 'Entrada' : 'Saída'}
                  </button>
                ))}
              </div>
              <input
                required
                value={txDesc}
                onChange={(e) => setTxDesc(e.target.value)}
                placeholder="Descrição"
                className="h-10 w-full rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--bg)] px-3 text-sm font-semibold"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  value={txCat}
                  onChange={(e) => setTxCat(e.target.value)}
                  placeholder="Categoria"
                  className="h-10 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--bg)] px-3 text-sm font-semibold"
                />
                <input
                  required
                  value={txVal}
                  onChange={(e) => setTxVal(e.target.value)}
                  placeholder="Valor (R$)"
                  className="h-10 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--bg)] px-3 text-sm font-mono-tabular font-bold"
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="date"
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                  className="h-10 flex-1 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--bg)] px-3 text-sm"
                />
                <Button type="submit" variant="finance" className="h-10">
                  <Plus className="h-4 w-4" aria-hidden="true" /> Salvar
                </Button>
              </div>
              {txErr && <p className="text-xs font-bold text-[var(--danger)]">{txErr}</p>}
            </form>
          </section>

          <section className="editorial-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold flex items-center gap-2">
                <Repeat className="h-4 w-4 text-[var(--finance-ink)]" aria-hidden="true" /> Custos fixos mensais
              </h2>
              <span className="font-mono-tabular text-sm font-bold text-[var(--finance-ink)]">
                {formatBRL(totalFixed)}/mês
              </span>
            </div>

            <ul className="space-y-2">
              {fixedCosts.map((f) => (
                <li
                  key={f.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border-2 border-[var(--line)] bg-[var(--bg)]/60 px-3.5 py-2.5 text-sm"
                >
                  <label className="flex items-center gap-2.5 min-w-0 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={f.active}
                      onChange={() =>
                        onChangeFixedCosts(
                          fixedCosts.map((x) => (x.id === f.id ? { ...x, active: !x.active } : x))
                        )
                      }
                      className="h-4 w-4 accent-[#F59E0B]"
                    />
                    <div className="min-w-0">
                      <p className={`font-bold truncate ${!f.active ? 'line-through opacity-50' : ''}`}>
                        {f.name}
                      </p>
                      <p className="text-[11px] font-semibold text-[var(--ink-muted)]">
                        {f.category} · vence dia {f.dueDay}
                      </p>
                    </div>
                  </label>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono-tabular text-xs font-bold">{formatBRL(f.amountCents)}</span>
                    <button
                      type="button"
                      onClick={() => onChangeFixedCosts(fixedCosts.filter((x) => x.id !== f.id))}
                      aria-label={`Remover ${f.name}`}
                      className="text-[var(--ink-muted)] hover:text-[var(--danger)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <form onSubmit={handleAddFixed} className="grid grid-cols-12 gap-2 pt-2 border-t-2 border-[var(--line)]">
              <input
                required
                value={fcName}
                onChange={(e) => setFcName(e.target.value)}
                placeholder="Ex.: Spotify"
                className="h-9 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--bg)] px-2.5 text-xs font-semibold col-span-5"
              />
              <input
                value={fcCat}
                onChange={(e) => setFcCat(e.target.value)}
                placeholder="Cat."
                className="h-9 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--bg)] px-2 text-xs font-semibold col-span-3 hidden sm:block"
              />
              <input
                required
                value={fcVal}
                onChange={(e) => setFcVal(e.target.value)}
                placeholder="R$"
                className="h-9 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--bg)] px-2 text-xs font-mono-tabular font-bold col-span-3 sm:col-span-2"
              />
              <input
                type="number"
                min={1}
                max={31}
                value={fcDue}
                onChange={(e) => setFcDue(e.target.value)}
                aria-label="Dia de vencimento"
                className="h-9 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--bg)] px-2 text-xs font-mono-tabular col-span-2 sm:col-span-1"
              />
              <Button type="submit" size="sm" variant="finance" className="col-span-2 sm:col-span-1 h-9 px-0">
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </form>
          </section>
        </div>
      </div>

      <section className="editorial-card p-5 sm:p-6">
        <h2 className="font-display text-2xl font-bold mb-4 capitalize">Lançamentos de {monthTitle}</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b-2 border-[var(--line)] text-left text-xs font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
              <tr>
                <th className="pb-3 pr-4">Data</th>
                <th className="pb-3 pr-4">Descrição</th>
                <th className="pb-3 pr-4">Categoria</th>
                <th className="pb-3 text-right">Valor</th>
                <th className="pb-3 w-10" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {monthlyTx.map((t) => (
                <tr key={t.id}>
                  <td className="py-3 pr-4 font-mono-tabular text-xs font-semibold text-[var(--ink-muted)]">
                    {new Date(`${t.transactionDate}T12:00:00`).toLocaleDateString('pt-BR')}
                  </td>
                  <td className="py-3 pr-4 font-bold">{t.description}</td>
                  <td className="py-3 pr-4">
                    <span className="rounded-full border border-[var(--cartoon-border)] bg-[var(--finance-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--finance-ink)]">
                      {t.category}
                    </span>
                  </td>
                  <td
                    className={`py-3 text-right font-mono-tabular font-bold ${
                      t.type === 'entrada' ? 'text-[var(--success)]' : 'text-[var(--ink)]'
                    }`}
                  >
                    {t.type === 'entrada' ? '+' : '-'}
                    {formatBRL(t.amountCents)}
                  </td>
                  <td className="py-3 pl-2 text-right">
                    <button
                      type="button"
                      onClick={() => onChangeTransactions(transactions.filter((x) => x.id !== t.id))}
                      aria-label="Excluir lançamento"
                      className="text-[var(--ink-muted)] hover:text-[var(--danger)]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
