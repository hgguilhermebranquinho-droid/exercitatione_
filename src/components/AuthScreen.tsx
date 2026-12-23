import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, Lock, ShieldCheck, UserPlus } from 'lucide-react';
import 'altcha';
import { API_BASE_URL, hasBackendApi, isSupabaseConfigured, supabase } from '../lib/supabase';
import { secureApiFetch, setClientAuthToken } from '../lib/security';
import type { AuthUser } from '../types/domain';
import { CartoonBrandLogo, CartoonStudyFlame, CartoonWorkoutFlame } from './CartoonArt';
import { Button } from './ui/Button';

interface AuthScreenProps {
  onAuthenticated: (user: AuthUser) => void;
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [altchaPayload, setAltchaPayload] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const widgetRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setAltchaPayload('');
    const el = widgetRef.current;
    if (!el) return;
    const onState = (e: Event) => {
      const detail = (e as CustomEvent<{ state?: string; payload?: string }>).detail;
      if (detail?.state === 'verified' && detail.payload) {
        setAltchaPayload(detail.payload);
      } else {
        setAltchaPayload('');
      }
    };
    el.addEventListener('statechange', onState);
    return () => el.removeEventListener('statechange', onState);
  }, [mode]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (hasBackendApi && !altchaPayload) {
      setError('Conclua a verificação anti-bot ALTCHA antes de continuar.');
      return;
    }

    setLoading(true);
    try {
      // Modo 1: BFF de segurança ativo (local ou backend publicado)
      if (hasBackendApi) {
        const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/signup';
        const res = await secureApiFetch(endpoint, {
          method: 'POST',
          body: JSON.stringify({
            email,
            password,
            displayName: mode === 'signup' ? displayName : undefined,
            altcha: altchaPayload,
          }),
        });

        const data = (await res.json()) as {
          error?: string;
          user?: AuthUser;
          token?: string | null;
          session?: { access_token: string; refresh_token: string } | null;
        };

        if (!res.ok || !data.user) {
          setError(data.error ?? 'Falha na autenticação.');
          return;
        }

        if (data.token) {
          setClientAuthToken(data.token);
        }
        if (data.session && supabase) {
          await supabase.auth.setSession(data.session);
        }

        onAuthenticated(data.user);
        return;
      }

      // Modo 2: Hospedagem estática (Netlify) conectada direto ao Supabase Auth
      if (!isSupabaseConfigured || !supabase) {
        setError(
          'Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY nas variáveis de ambiente da Netlify.'
        );
        return;
      }

      if (mode === 'login') {
        const { data, error: sbErr } = await supabase.auth.signInWithPassword({ email, password });
        if (sbErr || !data.user) {
          setError(
            sbErr?.message?.includes('Email not confirmed')
              ? 'Confirme seu e-mail antes de entrar (ou desative "Confirm email" no painel do Supabase).'
              : sbErr?.message ?? 'E-mail ou senha inválidos.'
          );
          return;
        }
        if (data.session?.access_token) {
          setClientAuthToken(data.session.access_token);
        }
        onAuthenticated({
          id: data.user.id,
          email: data.user.email,
          displayName: (data.user.user_metadata?.display_name as string | undefined) || 'Usuário',
        });
      } else {
        const cleanName = displayName.trim() || email.split('@')[0] || 'Usuário';
        const { data, error: sbErr } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { display_name: cleanName } },
        });
        if (sbErr || !data.user) {
          setError(sbErr?.message ?? 'Não foi possível criar sua conta.');
          return;
        }
        if (!data.session) {
          setError(
            'Conta criada! Verifique seu e-mail para confirmar o cadastro ou desative "Confirm email" no Supabase.'
          );
          return;
        }
        setClientAuthToken(data.session.access_token);
        onAuthenticated({
          id: data.user.id,
          email: data.user.email,
          displayName: cleanName,
        });
      }
    } catch {
      setError('Servidor indisponível. Verifique sua conexão ou as variáveis do Supabase.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-8">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-[2rem] border-2 border-[var(--cartoon-border)] bg-[var(--surface)] shadow-[0_8px_0_var(--cartoon-shadow)] md:grid-cols-12">
        {/* Coluna Cartoon Pastel */}
        <section className="flex flex-col justify-between border-b-2 md:border-b-0 md:border-r-2 border-[var(--cartoon-border)] bg-gradient-to-br from-[#FEF6D8] via-[#E0EEFF] to-[#DCFDF7] dark:from-[#26223A] dark:via-[#1E293B] dark:to-[#182B2E] p-8 md:col-span-5 md:p-10">
          <div>
            <div className="mb-8 flex items-center gap-3">
              <CartoonBrandLogo className="h-12 w-12" />
              <div>
                <span className="font-display text-3xl font-bold tracking-tight block">exercitatione</span>
                <span className="text-xs font-bold uppercase tracking-widest text-[var(--ink-muted)]">
                  Pastel Edition
                </span>
              </div>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold leading-[1.12] tracking-tight text-[var(--ink)]">
              Sua rotina inteira em um só lugar, com contas isoladas.
            </h1>
            <p className="mt-4 text-sm font-medium leading-relaxed text-[var(--ink-muted)]">
              Treinos estilo Henvy, estudos com simulados, redações e provas, marcador de mangás e finanças pessoais — protegidos com Argon2id, ALTCHA, CSRF e isolamento por usuário.
            </p>
          </div>

          <div className="mt-8 space-y-3">
            <div className="flex items-center gap-3">
              <CartoonWorkoutFlame lit className="h-8 w-8" />
              <CartoonStudyFlame lit className="h-8 w-8" />
              <span className="text-xs font-bold text-[var(--ink)]">
                Chamas independentes de treino e estudo
              </span>
            </div>
            <div className="flex flex-wrap gap-2 text-xs font-bold">
              <span className="rounded-full border-2 border-[var(--cartoon-border)] bg-[var(--workout-pastel)] text-[var(--workout-ink)] px-3 py-1">
                Treino
              </span>
              <span className="rounded-full border-2 border-[var(--cartoon-border)] bg-[var(--study-pastel)] text-[var(--study-ink)] px-3 py-1">
                Estudos
              </span>
              <span className="rounded-full border-2 border-[var(--cartoon-border)] bg-[var(--reading-pastel)] text-[var(--reading-ink)] px-3 py-1">
                Mangás
              </span>
              <span className="rounded-full border-2 border-[var(--cartoon-border)] bg-[var(--finance-pastel)] text-[var(--finance-ink)] px-3 py-1">
                Finanças
              </span>
            </div>
          </div>
        </section>

        {/* Formulário de Login / Cadastro */}
        <section className="p-8 md:col-span-7 md:p-10">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold">
                {mode === 'login' ? 'Entrar na sua conta' : 'Criar nova conta'}
              </h2>
              <p className="text-sm font-medium text-[var(--ink-muted)]">
                Seus dados ficam vinculados exclusivamente ao seu usuário.
              </p>
            </div>
            <Lock className="h-5 w-5 text-[var(--ink-muted)] hidden sm:block" aria-hidden="true" />
          </div>

          <div className="mb-5 grid grid-cols-2 rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--surface-muted)] p-1 text-sm">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`rounded-xl py-2 font-bold transition-all ${
                mode === 'login'
                  ? 'bg-[var(--surface)] text-[var(--ink)] border-2 border-[var(--cartoon-border)] shadow-sm'
                  : 'text-[var(--ink-muted)]'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => setMode('signup')}
              className={`rounded-xl py-2 font-bold transition-all ${
                mode === 'signup'
                  ? 'bg-[var(--surface)] text-[var(--ink)] border-2 border-[var(--cartoon-border)] shadow-sm'
                  : 'text-[var(--ink-muted)]'
              }`}
            >
              Cadastrar
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--ink-muted)]">Nome</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Como quer ser chamado"
                  className="h-11 w-full rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--bg)] px-3.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[var(--workout)]"
                />
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--ink-muted)]">E-mail</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@exemplo.com"
                className="h-11 w-full rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--bg)] px-3.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[var(--workout)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--ink-muted)]">Senha</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 8 caracteres"
                className="h-11 w-full rounded-2xl border-2 border-[var(--cartoon-border)] bg-[var(--bg)] px-3.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[var(--workout)]"
              />
            </div>

            {hasBackendApi && (
              <div key={mode} className="pt-1">
                <altcha-widget
                  ref={widgetRef as React.RefObject<HTMLElement>}
                  challengeurl={`${API_BASE_URL}/api/altcha/challenge`}
                  hidefooter={true}
                />
              </div>
            )}

            {error && (
              <p
                role="alert"
                aria-live="assertive"
                className="rounded-2xl border-2 border-[var(--danger)]/40 bg-[var(--danger-soft)] px-3.5 py-2.5 text-xs font-bold text-[var(--danger)]"
              >
                {error}
              </p>
            )}

            <Button type="submit" variant="primary" className="w-full h-12" disabled={loading}>
              {mode === 'signup' ? (
                <UserPlus className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              )}
              {loading ? 'Verificando…' : mode === 'login' ? 'Entrar na minha conta' : 'Criar conta isolada'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </form>

          <p className="mt-5 text-center text-xs font-medium text-[var(--ink-muted)]">
            Cadastre duas contas diferentes para comprovar o isolamento completo entre usuários.
          </p>
        </section>
      </div>
    </div>
  );
}
