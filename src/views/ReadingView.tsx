import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  BookOpen,
  ExternalLink,
  ImagePlus,
  Link2,
  MessageSquarePlus,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import type { ProgressUnit, ReadingItem, ReadingKind, ReadingStatus } from '../types/domain';
import { buildSafeCoverSrc, isSafeHttpUrl, readingFormSchema, sanitizeText } from '../lib/security';
import { fileToDataUrl, uploadMediaToSupabase } from '../lib/repository';
import { CartoonBook, CartoonMangaCat, TAB_HERO_META } from '../components/CartoonArt';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';

interface ReadingViewProps {
  items: ReadingItem[];
  userId: string | null;
  onChange: (items: ReadingItem[]) => void;
}

const KIND_LABELS: Record<ReadingKind, string> = {
  manga: 'Mangá',
  livro: 'Livro',
  hq: 'HQ',
  artigo: 'Artigo',
};

const STATUS_LABELS: Record<ReadingStatus, string> = {
  lendo: 'Lendo',
  pausado: 'Pausado',
  concluido: 'Concluído',
  quero_ler: 'Quero ler',
};

function normalizeExternalLink(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return isSafeHttpUrl(withScheme) ? withScheme : null;
}

export function ReadingView({ items, userId, onChange }: ReadingViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [openedItemId, setOpenedItemId] = useState<string | null>(null);
  const [noteTarget, setNoteTarget] = useState<ReadingItem | null>(null);
  const [noteKind, setNoteKind] = useState<'nota' | 'lembrete'>('nota');
  const [noteText, setNoteText] = useState('');
  const [noteDate, setNoteDate] = useState('');

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [kind, setKind] = useState<ReadingKind>('manga');
  const [status, setStatus] = useState<ReadingStatus>('lendo');
  const [progressUnit, setProgressUnit] = useState<ProgressUnit>('capitulo');
  const [currentProgress, setCurrentProgress] = useState('1');
  const [totalProgress, setTotalProgress] = useState('');
  const [sourceLink, setSourceLink] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const sorted = [...items].sort((a, b) => b.lastReadAt.localeCompare(a.lastReadAt));
  const continueItem = sorted.find((i) => i.status === 'lendo') ?? sorted[0];
  const openedItem = items.find((i) => i.id === openedItemId) ?? null;

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>, setter: (val: string) => void) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setFormError('Imagem deve ter no máximo 5 MB.');
      return;
    }
    const remote = userId ? await uploadMediaToSupabase(userId, file) : null;
    setter(remote ?? (await fileToDataUrl(file)));
  };

  const handleAddItem = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const normalizedLink = normalizeExternalLink(sourceLink);
    if (sourceLink.trim() && !normalizedLink) {
      setFormError('Informe um link válido (ex.: https://site.com/manga).');
      return;
    }

    const parsed = readingFormSchema.safeParse({
      title,
      author,
      kind,
      status,
      progressUnit,
      currentProgress,
      totalProgress: totalProgress ? Number(totalProgress) : null,
      coverUrl: coverUrl || null,
      screenshotUrl: screenshotUrl || null,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Dados inválidos.');
      return;
    }

    const newItem: ReadingItem = {
      id: `rd-${Date.now()}`,
      title: sanitizeText(parsed.data.title),
      author: sanitizeText(parsed.data.author),
      kind: parsed.data.kind,
      status: parsed.data.status,
      progressUnit: parsed.data.progressUnit,
      currentProgress: parsed.data.currentProgress,
      totalProgress: parsed.data.totalProgress ?? null,
      sourceLink: normalizedLink,
      coverUrl: parsed.data.coverUrl || null,
      screenshotUrl: parsed.data.screenshotUrl || null,
      lastReadAt: new Date().toISOString(),
      notes: [],
    };
    onChange([newItem, ...items]);
    setTitle('');
    setAuthor('');
    setSourceLink('');
    setCoverUrl('');
    setScreenshotUrl('');
    setCurrentProgress('1');
    setTotalProgress('');
    setModalOpen(false);
  };

  const bumpProgress = (id: string, delta: number) => {
    onChange(
      items.map((item) =>
        item.id === id
          ? {
              ...item,
              currentProgress: Math.max(0, item.currentProgress + delta),
              lastReadAt: new Date().toISOString(),
            }
          : item
      )
    );
  };

  const updateOpenedField = (patch: Partial<ReadingItem>) => {
    if (!openedItem) return;
    onChange(
      items.map((item) =>
        item.id === openedItem.id
          ? { ...item, ...patch, lastReadAt: new Date().toISOString() }
          : item
      )
    );
  };

  const removeItem = (id: string) => {
    if (openedItemId === id) setOpenedItemId(null);
    onChange(items.filter((i) => i.id !== id));
  };

  const handleAddNote = (e: FormEvent) => {
    e.preventDefault();
    if (!noteTarget || !noteText.trim()) return;
    const clean = sanitizeText(noteText);
    if (!clean) return;
    onChange(
      items.map((item) =>
        item.id === noteTarget.id
          ? {
              ...item,
              notes: [
                {
                  id: `rn-${Date.now()}`,
                  readingItemId: item.id,
                  kind: noteKind,
                  content: clean,
                  remindOn: noteKind === 'lembrete' && noteDate ? noteDate : null,
                  createdAt: new Date().toISOString().slice(0, 10),
                },
                ...item.notes,
              ],
            }
          : item
      )
    );
    setNoteText('');
    setNoteDate('');
    setNoteTarget(null);
  };

  return (
    <div className="space-y-6">
      <header
        className={`editorial-card ${TAB_HERO_META.leitura.bgClass} p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4`}
      >
        <div className="flex items-center gap-4">
          <CartoonMangaCat className="h-20 w-20 shrink-0" />
          <div>
            <span
              className={`inline-block rounded-full border border-[var(--cartoon-border)] px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider ${TAB_HERO_META.leitura.badgeClass}`}
            >
              Aba 1 · {TAB_HERO_META.leitura.title}
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight mt-1">
              Marcador de leitura &amp; mangás
            </h1>
            <p className="text-xs sm:text-sm font-semibold text-[var(--ink-muted)] mt-0.5">
              {TAB_HERO_META.leitura.subtitle}
            </p>
          </div>
        </div>
        <Button variant="reading" onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" /> Nova obra
        </Button>
      </header>

      {continueItem && (
        <section className="editorial-card bg-[var(--reading-soft)] p-5 sm:p-6 flex flex-col sm:flex-row gap-5 items-start sm:items-center justify-between">
          <button
            type="button"
            onClick={() => setOpenedItemId(continueItem.id)}
            className="flex items-center gap-4 min-w-0 text-left flex-1 group"
          >
            <div className="h-24 w-17 shrink-0 overflow-hidden rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--surface)] flex items-center justify-center">
              {buildSafeCoverSrc(continueItem.coverUrl) ? (
                <img
                  src={buildSafeCoverSrc(continueItem.coverUrl)!}
                  alt={continueItem.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <BookOpen className="h-6 w-6 text-[var(--reading-ink)]" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--cartoon-border)] bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--reading-ink)]">
                <Play className="h-3 w-3 fill-current" aria-hidden="true" /> Continuar de onde parei
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold truncate mt-1 group-hover:underline">
                {continueItem.title}
              </h2>
              <p className="text-sm font-semibold text-[var(--ink-muted)] font-mono-tabular mt-1">
                {continueItem.progressUnit === 'capitulo' ? 'Capítulo' : 'Página'}{' '}
                <strong className="text-[var(--ink)]">{continueItem.currentProgress}</strong>
                {continueItem.totalProgress ? ` de ${continueItem.totalProgress}` : ''}
                {' · '}
                {new Date(continueItem.lastReadAt).toLocaleDateString('pt-BR')}
              </p>
            </div>
          </button>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {normalizeExternalLink(continueItem.sourceLink) && (
              <a
                href={normalizeExternalLink(continueItem.sourceLink)!}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center gap-1.5 rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--surface)] px-4 text-sm font-bold text-[var(--ink)] hover:bg-[var(--surface-muted)]"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" /> Abrir link
              </a>
            )}
            <Button variant="primary" onClick={() => bumpProgress(continueItem.id, 1)}>
              +1 {continueItem.progressUnit === 'capitulo' ? 'Cap.' : 'Pág.'}
            </Button>
          </div>
        </section>
      )}

      {sorted.length === 0 ? (
        <div className="editorial-card p-10 text-center">
          <CartoonBook className="h-12 w-12 mx-auto" />
          <p className="font-display text-xl font-bold mt-3">Nenhum livro ou mangá cadastrado ainda</p>
          <p className="text-sm text-[var(--ink-muted)] mt-1">
            Clique em &ldquo;Nova obra&rdquo; para marcar seu capítulo ou página atual.
          </p>
        </div>
      ) : (
        <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {sorted.map((item) => {
            const safeCover = buildSafeCoverSrc(item.coverUrl);
            const safeShot = buildSafeCoverSrc(item.screenshotUrl);
            const validLink = normalizeExternalLink(item.sourceLink);
            const pct = item.totalProgress
              ? Math.min(100, Math.round((item.currentProgress / item.totalProgress) * 100))
              : null;

            return (
              <article key={item.id} className="editorial-card flex flex-col overflow-hidden">
                <div className="flex gap-4 p-5">
                  <button
                    type="button"
                    onClick={() => setOpenedItemId(item.id)}
                    aria-label={`Abrir detalhes de ${item.title}`}
                    className="h-28 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--reading-soft)] flex items-center justify-center hover:opacity-90"
                  >
                    {safeCover ? (
                      <img src={safeCover} alt={item.title} className="h-full w-full object-cover" />
                    ) : (
                      <div className="p-2 text-center">
                        <BookOpen className="h-5 w-5 mx-auto text-[var(--reading-ink)]" aria-hidden="true" />
                        <span className="mt-1 block text-[10px] font-bold uppercase tracking-wider text-[var(--reading-ink)]">
                          {KIND_LABELS[item.kind]}
                        </span>
                      </div>
                    )}
                  </button>

                  <div className="min-w-0 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="rounded-full border border-[var(--cartoon-border)] bg-[var(--reading-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--reading-ink)]">
                          {KIND_LABELS[item.kind]} · {STATUS_LABELS[item.status]}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          aria-label={`Remover ${item.title}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setOpenedItemId(item.id)}
                        className="text-left w-full"
                      >
                        <h3 className="font-display text-xl font-bold mt-2 truncate hover:underline">
                          {item.title}
                        </h3>
                      </button>
                      {item.author && (
                        <p className="text-xs font-semibold text-[var(--ink-muted)] truncate">{item.author}</p>
                      )}
                    </div>

                    <div className="mt-3">
                      <div className="flex items-center justify-between text-xs font-mono-tabular font-bold">
                        <span>
                          {item.progressUnit === 'capitulo' ? 'Cap.' : 'Pág.'} {item.currentProgress}
                          {item.totalProgress ? ` / ${item.totalProgress}` : ''}
                        </span>
                        {pct !== null && <span className="text-[var(--reading-ink)]">{pct}%</span>}
                      </div>
                      {pct !== null && (
                        <div className="mt-1.5 h-2.5 w-full rounded-full border border-[var(--cartoon-border)] bg-[var(--surface-muted)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--reading)] transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {safeShot && (
                  <button
                    type="button"
                    onClick={() => setOpenedItemId(item.id)}
                    className="px-5 pb-3 text-left"
                  >
                    <img
                      src={safeShot}
                      alt={`Print salvo de ${item.title}`}
                      className="h-28 w-full rounded-2xl border-2 border-[var(--cartoon-border)] object-cover"
                    />
                  </button>
                )}

                {item.notes.length > 0 && (
                  <div className="border-t-2 border-[var(--line)] bg-[var(--surface-muted)]/60 px-5 py-3 space-y-2">
                    {item.notes.slice(0, 2).map((n) => (
                      <p key={n.id} className="text-xs font-medium leading-relaxed text-[var(--ink)]">
                        <span
                          className={`mr-1.5 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                            n.kind === 'lembrete'
                              ? 'bg-[var(--finance-soft)] text-[var(--finance-ink)]'
                              : 'bg-[var(--reading-soft)] text-[var(--reading-ink)]'
                          }`}
                        >
                          {n.kind}
                        </span>
                        {n.content}
                      </p>
                    ))}
                  </div>
                )}

                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t-2 border-[var(--line)] px-4 py-3">
                  <Button size="sm" variant="secondary" onClick={() => setOpenedItemId(item.id)}>
                    Abrir obra
                  </Button>
                  <div className="flex items-center gap-1.5">
                    {validLink && (
                      <a
                        href={validLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Abrir link da obra"
                        aria-label={`Abrir link de ${item.title}`}
                        className="inline-flex h-9 items-center gap-1 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-2.5 text-xs font-bold hover:opacity-90"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => setNoteTarget(item)}>
                      <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" /> Nota
                    </Button>
                    <Button size="sm" variant="reading" onClick={() => bumpProgress(item.id, 1)}>
                      +1
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Modal: Detalhes completos da obra já enviada (permite abrir link, ver print, notas e editar dados) */}
      <Modal
        open={Boolean(openedItem)}
        title={openedItem?.title ?? 'Detalhes da obra'}
        onClose={() => setOpenedItemId(null)}
      >
        {openedItem && (
          <div className="space-y-4">
            <div className="flex gap-4">
              <div className="h-32 w-22 shrink-0 overflow-hidden rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--reading-soft)] flex items-center justify-center">
                {buildSafeCoverSrc(openedItem.coverUrl) ? (
                  <img
                    src={buildSafeCoverSrc(openedItem.coverUrl)!}
                    alt={openedItem.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <BookOpen className="h-7 w-7 text-[var(--reading-ink)]" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  {KIND_LABELS[openedItem.kind]} · {STATUS_LABELS[openedItem.status]}
                </p>
                {openedItem.author && <p className="text-sm font-semibold">Autor: {openedItem.author}</p>}
                <p className="text-xs font-mono-tabular text-[var(--ink-muted)]">
                  Última leitura: {new Date(openedItem.lastReadAt).toLocaleString('pt-BR')}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <label className="text-xs font-bold">
                    {openedItem.progressUnit === 'capitulo' ? 'Capítulo:' : 'Página:'}
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={openedItem.currentProgress}
                      onChange={(e) => updateOpenedField({ currentProgress: Math.max(0, Number(e.target.value) || 0) })}
                      className="ml-2 h-8 w-20 rounded-lg border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-2 font-mono-tabular font-bold"
                    />
                  </label>
                  <select
                    value={openedItem.status}
                    onChange={(e) => updateOpenedField({ status: e.target.value as ReadingStatus })}
                    className="h-8 rounded-lg border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-2 text-xs font-bold"
                  >
                    <option value="lendo">Lendo</option>
                    <option value="pausado">Pausado</option>
                    <option value="concluido">Concluído</option>
                    <option value="quero_ler">Quero ler</option>
                  </select>
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[var(--ink-muted)]">
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" /> Link da obra
              </label>
              <div className="flex gap-2">
                <input
                  value={openedItem.sourceLink ?? ''}
                  onChange={(e) => updateOpenedField({ sourceLink: e.target.value })}
                  placeholder="https://..."
                  className="h-10 flex-1 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-3 text-sm"
                />
                {normalizeExternalLink(openedItem.sourceLink) && (
                  <a
                    href={normalizeExternalLink(openedItem.sourceLink)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--reading-pastel)] px-3 text-xs font-bold text-[var(--reading-ink)]"
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" /> Abrir
                  </a>
                )}
              </div>
            </div>

            {buildSafeCoverSrc(openedItem.screenshotUrl) && (
              <div>
                <p className="mb-1 text-xs font-bold text-[var(--ink-muted)]">Print salvo</p>
                <img
                  src={buildSafeCoverSrc(openedItem.screenshotUrl)!}
                  alt={`Print de ${openedItem.title}`}
                  className="max-h-60 w-full rounded-2xl border-2 border-[var(--cartoon-border)] object-contain bg-black/20"
                />
              </div>
            )}

            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-bold text-[var(--ink-muted)]">
                  Notas &amp; Lembretes ({openedItem.notes.length})
                </p>
                <Button size="sm" variant="ghost" onClick={() => setNoteTarget(openedItem)}>
                  <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" /> Nova nota
                </Button>
              </div>
              {openedItem.notes.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)] italic">Nenhuma nota cadastrada.</p>
              ) : (
                <ul className="space-y-2 max-h-40 overflow-y-auto">
                  {openedItem.notes.map((n) => (
                    <li
                      key={n.id}
                      className="rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-2.5 text-xs"
                    >
                      <span className="font-extrabold uppercase mr-1.5">{n.kind}:</span>
                      {n.content}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Modal: Adicionar nova obra */}
      <Modal open={modalOpen} title="Adicionar livro ou mangá" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleAddItem} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--ink-muted)]">Nome da obra</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Vinland Saga"
                className="h-10 w-full rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-3 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--ink-muted)]">Autor</label>
              <input
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Opcional"
                className="h-10 w-full rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-3 text-sm font-semibold"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--ink-muted)]">Tipo</label>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as ReadingKind)}
                className="h-10 w-full rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-2 text-sm font-semibold"
              >
                <option value="manga">Mangá</option>
                <option value="livro">Livro</option>
                <option value="hq">HQ</option>
                <option value="artigo">Artigo</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--ink-muted)]">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ReadingStatus)}
                className="h-10 w-full rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-2 text-sm font-semibold"
              >
                <option value="lendo">Lendo</option>
                <option value="pausado">Pausado</option>
                <option value="concluido">Concluído</option>
                <option value="quero_ler">Quero ler</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--ink-muted)]">Unidade</label>
              <select
                value={progressUnit}
                onChange={(e) => setProgressUnit(e.target.value as ProgressUnit)}
                className="h-10 w-full rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-2 text-sm font-semibold"
              >
                <option value="capitulo">Capítulo</option>
                <option value="pagina">Página</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--ink-muted)]">Onde parei</label>
              <input
                type="number"
                min={0}
                step="0.5"
                value={currentProgress}
                onChange={(e) => setCurrentProgress(e.target.value)}
                className="h-10 w-full rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-3 text-sm font-mono-tabular font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--ink-muted)]">Total (opcional)</label>
              <input
                type="number"
                min={0}
                value={totalProgress}
                onChange={(e) => setTotalProgress(e.target.value)}
                className="h-10 w-full rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-3 text-sm font-mono-tabular font-bold"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[var(--ink-muted)]">
              Link da obra (opcional)
            </label>
            <input
              value={sourceLink}
              onChange={(e) => setSourceLink(e.target.value)}
              placeholder="https://site.com/leitura"
              className="h-10 w-full rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-3 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[var(--ink-muted)]">
              Capa (URL protegida por SSRF filter ou upload)
            </label>
            <div className="flex gap-2">
              <input
                value={coverUrl}
                onChange={(e) => setCoverUrl(e.target.value)}
                placeholder="https://..."
                className="h-10 flex-1 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-3 text-sm"
              />
              <label className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-3 text-xs font-bold">
                <ImagePlus className="h-4 w-4" aria-hidden="true" /> Upload
                <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUpload(e, setCoverUrl)} />
              </label>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[var(--ink-muted)]">Print opcional</label>
            <label className="flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[var(--cartoon-border)] text-xs font-semibold text-[var(--ink-muted)] hover:bg-[var(--surface-muted)]">
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
              {screenshotUrl ? 'Print carregado (clique para trocar)' : 'Enviar imagem de print'}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUpload(e, setScreenshotUrl)} />
            </label>
          </div>

          {formError && <p className="text-xs font-bold text-[var(--danger)]">{formError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="reading">
              Salvar obra
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Nova nota/lembrete */}
      <Modal open={Boolean(noteTarget)} title={`Nota em ${noteTarget?.title ?? ''}`} onClose={() => setNoteTarget(null)}>
        <form onSubmit={handleAddNote} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {(['nota', 'lembrete'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setNoteKind(k)}
                className={`h-10 rounded-xl border-2 text-xs font-extrabold uppercase tracking-wider ${
                  noteKind === k
                    ? 'border-[var(--cartoon-border)] bg-[var(--reading-pastel)] text-[var(--reading-ink)]'
                    : 'border-[var(--line)] text-[var(--ink-muted)]'
                }`}
              >
                {k}
              </button>
            ))}
          </div>
          <textarea
            required
            rows={3}
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Escreva um bilhete ou lembrete curto..."
            className="w-full rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] p-3 text-sm font-medium"
          />
          {noteKind === 'lembrete' && (
            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--ink-muted)]">Data do lembrete</label>
              <input
                type="date"
                value={noteDate}
                onChange={(e) => setNoteDate(e.target.value)}
                className="h-10 w-full rounded-xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] px-3 text-sm"
              />
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setNoteTarget(null)}>
              Cancelar
            </Button>
            <Button type="submit" variant="reading">
              Adicionar
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
