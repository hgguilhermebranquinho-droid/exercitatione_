import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, Palette } from 'lucide-react';
import { toIsoDate } from '../lib/streaks';
import { Button } from './ui/Button';

export interface CalendarBadge {
  key: string;
  label: string;
  colorHex: string;
  shape?: 'circle' | 'triangle' | 'square';
}

export interface CalendarLegendItem {
  key: string;
  label: string;
  colorKey: string;
  colorHex: string;
  shape?: 'circle' | 'triangle' | 'square';
}

export interface CalendarHoverItem {
  label: string;
  colorHex?: string;
}

interface DomainCalendarProps {
  title?: string;
  legend: CalendarLegendItem[];
  /** Lista de cores de preenchimento do quadrado inteiro (1 cor = sólido; N cores = N faixas na ordem) */
  getDayFillColors?: (isoDate: string) => string[];
  /** Lista de compromissos exibidos no tooltip ao passar o cursor sobre a data */
  getDayHoverItems?: (isoDate: string) => CalendarHoverItem[];
  /** Marcadores de canto (bolinha = simulado, quadrado = redação, triângulo = prova) */
  getBadgesForDate: (isoDate: string) => CalendarBadge[];
  renderDayDetails: (selectedIso: string) => ReactNode;
  selectedDate?: string;
  onSelectDate?: (isoDate: string) => void;
  visibleMonth?: string;
  onChangeVisibleMonth?: (ym: string) => void;
  highlightHex?: string;
  highlightColorKey?: string;
  onChangeColor?: (colorKey: string, hex: string) => void;
}

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

const PASTEL_PRESETS = [
  '#A855F7', // Roxo
  '#FB923C', // Laranja
  '#60A5FA', // Azul
  '#5EEAD4', // Menta
  '#FDA4AF', // Coral
  '#86EFAC', // Verde
  '#FDE68A', // Amarelo
  '#D8B4FE', // Lavanda
];

function buildStripedBackground(colors: string[]): string | undefined {
  if (colors.length === 0) return undefined;
  if (colors.length === 1) return colors[0];
  const step = 100 / colors.length;
  const stops = colors.map((c, idx) => {
    const start = (idx * step).toFixed(2);
    const end = ((idx + 1) * step).toFixed(2);
    return `${c} ${start}% ${end}%`;
  });
  return `linear-gradient(90deg, ${stops.join(', ')})`;
}

function ShapeMarker({
  colorHex,
  shape = 'circle',
}: {
  colorHex: string;
  shape?: 'circle' | 'triangle' | 'square';
}) {
  if (shape === 'triangle') {
    return (
      <svg viewBox="0 0 12 12" className="h-3 w-3 shrink-0 drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)]" aria-hidden="true">
        <polygon points="6,1 11,11 1,11" fill={colorHex} stroke="#1E1B24" strokeWidth="1.4" strokeLinejoin="round" />
      </svg>
    );
  }
  const shapeClass = shape === 'square' ? 'rounded-[3px]' : 'rounded-full';
  return (
    <span
      className={`h-2.5 w-2.5 shrink-0 border border-[#1E1B24] shadow-[0_1px_1px_rgba(0,0,0,0.35)] ${shapeClass}`}
      style={{ backgroundColor: colorHex }}
    />
  );
}

export function DomainCalendar({
  title,
  legend,
  getDayFillColors,
  getDayHoverItems,
  getBadgesForDate,
  renderDayDetails,
  selectedDate,
  onSelectDate,
  visibleMonth,
  onChangeVisibleMonth,
  highlightHex = '#DBEAFE',
  highlightColorKey = 'calendarHighlight',
  onChangeColor,
}: DomainCalendarProps) {
  const todayIso = toIsoDate();
  const [internalSelected, setInternalSelected] = useState(todayIso);
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);
  const [showColorMenu, setShowColorMenu] = useState(false);

  const activeDay = selectedDate ?? internalSelected;
  const setActiveDay = (iso: string) => {
    setInternalSelected(iso);
    onSelectDate?.(iso);
  };

  const [cursor, setCursor] = useState(() => {
    const base = visibleMonth ? new Date(`${visibleMonth}-01T12:00:00`) : new Date();
    return { year: base.getFullYear(), month: base.getMonth() };
  });

  useEffect(() => {
    if (!visibleMonth) return;
    const [y, m] = visibleMonth.split('-').map(Number);
    if (y && m && (y !== cursor.year || m - 1 !== cursor.month)) {
      setCursor({ year: y, month: m - 1 });
    }
  }, [visibleMonth, cursor.year, cursor.month]);

  const monthLabel = new Date(cursor.year, cursor.month, 1).toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
  });

  const daysGrid = useMemo(() => {
    const first = new Date(cursor.year, cursor.month, 1);
    const startOffset = first.getDay();
    const totalDays = new Date(cursor.year, cursor.month + 1, 0).getDate();
    const cells: (string | null)[] = Array(startOffset).fill(null);
    for (let d = 1; d <= totalDays; d += 1) {
      cells.push(
        `${cursor.year}-${String(cursor.month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      );
    }
    return cells;
  }, [cursor]);

  const shiftMonth = (delta: number) => {
    const next = new Date(cursor.year, cursor.month + delta, 1);
    const ny = next.getFullYear();
    const nm = next.getMonth();
    setCursor({ year: ny, month: nm });
    onChangeVisibleMonth?.(`${ny}-${String(nm + 1).padStart(2, '0')}`);
  };

  return (
    <section className="grid gap-5 lg:grid-cols-12">
      <div className="editorial-card p-5 sm:p-6 lg:col-span-8">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && (
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-muted)] mb-0.5">
                {title}
              </p>
            )}
            <h2 className="font-display text-2xl font-bold capitalize">{monthLabel}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-3.5 text-xs font-semibold text-[var(--ink-muted)]">
              {legend.map((item) => (
                <span key={item.key} className="inline-flex items-center gap-1.5">
                  <ShapeMarker colorHex={item.colorHex} shape={item.shape} />
                  {item.label}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onChangeColor && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setShowColorMenu((s) => !s)}
                aria-expanded={showColorMenu}
                aria-label="Personalizar cores do calendário"
              >
                <Palette className="h-3.5 w-3.5" aria-hidden="true" /> Cores
              </Button>
            )}

            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                const d = new Date();
                const ny = d.getFullYear();
                const nm = d.getMonth();
                setCursor({ year: ny, month: nm });
                onChangeVisibleMonth?.(`${ny}-${String(nm + 1).padStart(2, '0')}`);
                setActiveDay(todayIso);
              }}
            >
              Hoje
            </Button>

            <div
              className="inline-flex flex-col overflow-hidden rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] shadow-[0_2px_0_var(--cartoon-shadow)]"
              role="group"
              aria-label="Navegação de meses"
            >
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                title="Mês anterior"
                aria-label="Mês anterior"
                className="flex h-5 w-8 items-center justify-center border-b border-[var(--line)] hover:bg-[var(--surface)]"
              >
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                title="Próximo mês"
                aria-label="Próximo mês"
                className="flex h-5 w-8 items-center justify-center hover:bg-[var(--surface)]"
              >
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {showColorMenu && onChangeColor && (
          <div className="mb-4 rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] p-3.5 space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
              Personalize as cores deste calendário
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {legend.map((item) => (
                <div
                  key={item.colorKey}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2"
                >
                  <span className="text-xs font-bold">{item.label}</span>
                  <div className="flex items-center gap-1">
                    {PASTEL_PRESETS.slice(0, 5).map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => onChangeColor(item.colorKey, hex)}
                        aria-label={`Cor ${hex} para ${item.label}`}
                        className={`h-5 w-5 rounded-full border ${
                          item.colorHex.toLowerCase() === hex.toLowerCase()
                            ? 'border-2 border-[var(--cartoon-border)] scale-110'
                            : 'border-[var(--line-strong)]'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                    <input
                      type="color"
                      value={item.colorHex}
                      onChange={(e) => onChangeColor(item.colorKey, e.target.value)}
                      aria-label={`Escolher cor personalizada para ${item.label}`}
                      className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                  </div>
                </div>
              ))}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2">
                <span className="text-xs font-bold">Destaque do dia atual</span>
                <div className="flex items-center gap-1">
                  {PASTEL_PRESETS.slice(0, 5).map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => onChangeColor(highlightColorKey, hex)}
                      aria-label={`Cor ${hex} para destaque do dia`}
                      className="h-5 w-5 rounded-full border border-[var(--line-strong)]"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    value={highlightHex}
                    onChange={(e) => onChangeColor(highlightColorKey, e.target.value)}
                    aria-label="Cor personalizada do destaque do dia"
                    className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-muted)] mb-2">
          {WEEKDAYS.map((w) => (
            <div key={w} className="py-1">
              {w}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {daysGrid.map((iso, idx) => {
            if (!iso) return <div key={`empty-${cursor.year}-${cursor.month}-${idx}`} className="h-14 sm:h-16" />;
            const badges = getBadgesForDate(iso);
            const fillColors = getDayFillColors ? getDayFillColors(iso) : [];
            const fillBackground = buildStripedBackground(fillColors);
            const hoverItems = getDayHoverItems ? getDayHoverItems(iso) : [];
            const isHovered = hoveredDay === iso;
            const isFirstRow = idx < 7;
            const isSelected = iso === activeDay;
            const isToday = iso === todayIso;
            const dayNum = Number(iso.slice(8, 10));

            const cellStyle = fillBackground
              ? { background: fillBackground }
              : isToday
                ? { backgroundColor: highlightHex }
                : undefined;

            return (
              <div
                key={iso}
                className="relative"
                onMouseEnter={() => setHoveredDay(iso)}
                onMouseLeave={() => setHoveredDay((cur) => (cur === iso ? null : cur))}
              >
                <button
                  type="button"
                  onClick={() => setActiveDay(iso)}
                  onFocus={() => setHoveredDay(iso)}
                  onBlur={() => setHoveredDay((cur) => (cur === iso ? null : cur))}
                  aria-label={`Dia ${dayNum}${
                    badges.length ? `: ${badges.map((b) => b.label).join(', ')}` : ''
                  }${fillColors.length ? ` (${fillColors.length} atividade(s))` : ''}`}
                  aria-pressed={isSelected}
                  style={cellStyle}
                  className={`relative flex w-full h-14 sm:h-16 flex-col items-start justify-between rounded-2xl border-2 p-1.5 sm:p-2 transition-all active:scale-[0.97] overflow-hidden ${
                    isSelected
                      ? 'border-[var(--cartoon-border)] ring-2 ring-[var(--cartoon-border)] ring-offset-1 shadow-[0_3px_0_var(--cartoon-shadow)]'
                      : isToday
                        ? 'border-[var(--cartoon-border)]'
                        : 'border-[var(--line)] hover:border-[var(--cartoon-border)]'
                  } ${!fillBackground && !isToday ? 'bg-[var(--surface-muted)]' : ''}`}
                >
                  {/* Número do dia com pílula de contraste garantido sobre qualquer faixa */}
                  <span
                    className={`font-mono-tabular text-xs font-bold leading-none px-1.5 py-0.5 rounded-md ${
                      fillBackground
                        ? 'bg-black/45 text-white backdrop-blur-[2px]'
                        : isToday
                          ? 'bg-white/85 text-[#1E1B24]'
                          : 'text-[var(--ink)]'
                    }`}
                  >
                    {dayNum}
                  </span>

                  {/* Marcadores de provas, redações e simulados agrupados no canto superior direito */}
                  {badges.length > 0 && (
                    <div
                      className="absolute top-1.5 right-1.5 flex items-center gap-0.5 rounded-full bg-white/85 px-1 py-0.5 shadow-sm"
                      aria-hidden="true"
                    >
                      {badges.map((b) => (
                        <ShapeMarker key={b.key} colorHex={b.colorHex} shape={b.shape} />
                      ))}
                    </div>
                  )}
                </button>

                {/* Tooltip ao passar o mouse na data do calendário */}
                {isHovered && (
                  <div
                    role="tooltip"
                    className={`pointer-events-none absolute left-1/2 -translate-x-1/2 z-40 w-56 rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--surface)] p-2.5 text-left text-xs shadow-xl ${
                      isFirstRow ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
                    }`}
                  >
                    <p className="font-display font-bold text-[var(--ink)] mb-1 capitalize">
                      {new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                      })}
                    </p>
                    {hoverItems.length === 0 ? (
                      <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                        Nenhum compromisso cadastrado para este dia.
                      </p>
                    ) : (
                      <ul className="space-y-1">
                        {hoverItems.slice(0, 5).map((item, i) => (
                          <li key={i} className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink)]">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full border border-black/30"
                              style={{ backgroundColor: item.colorHex || 'var(--cartoon-border)' }}
                            />
                            <span className="truncate">{item.label}</span>
                          </li>
                        ))}
                        {hoverItems.length > 5 && (
                          <li className="text-[10px] font-bold text-[var(--ink-muted)]">
                            +{hoverItems.length - 5} compromisso(s)
                          </li>
                        )}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Painel do dia selecionado */}
      <aside className="editorial-card p-5 sm:p-6 lg:col-span-4 flex flex-col">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
          Detalhes do dia
        </p>
        <h3 className="font-display text-2xl font-bold mt-1 capitalize">
          {new Date(`${activeDay}T12:00:00`).toLocaleDateString('pt-BR', {
            day: 'numeric',
            month: 'long',
          })}
        </h3>
        <div className="mt-4 space-y-3 flex-1">{renderDayDetails(activeDay)}</div>
      </aside>
    </section>
  );
}
