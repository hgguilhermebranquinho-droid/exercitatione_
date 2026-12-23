import type { AppState, AuthUser } from '../types/domain';
import { buildEmptyState } from './demoData';
import { secureApiFetch, setClientAuthToken } from './security';
import { supabase } from './supabase';

export async function fetchAuthenticatedUser(): Promise<AuthUser | null> {
  try {
    const res = await secureApiFetch('/api/auth/me');
    if (res.ok) {
      const data = (await res.json()) as { user?: AuthUser };
      if (data.user) return data.user;
    }
  } catch {
    // Tenta sessão Supabase direta caso BFF não esteja acessível
  }

  if (supabase) {
    const { data } = await supabase.auth.getSession();
    if (data.session?.user) {
      setClientAuthToken(data.session.access_token);
      return {
        id: data.session.user.id,
        email: data.session.user.email,
        displayName:
          (data.session.user.user_metadata?.display_name as string | undefined) || 'Usuário',
      };
    }
  }

  return null;
}

export async function fetchUserState(displayName = 'Usuário'): Promise<AppState> {
  const res = await secureApiFetch('/api/data/state');
  if (!res.ok) {
    throw new Error('Não foi possível carregar os dados da sua conta.');
  }
  const data = (await res.json()) as { state?: Partial<AppState> };
  const empty = buildEmptyState(displayName);
  if (!data.state) return empty;
  return {
    ...empty,
    ...data.state,
    preferences: { ...empty.preferences, ...(data.state.preferences ?? {}) },
    readingItems: data.state.readingItems ?? [],
    studySchedules: data.state.studySchedules ?? [],
    studySessions: data.state.studySessions ?? [],
    studyAssessments: data.state.studyAssessments ?? [],
    workouts: data.state.workouts ?? [],
    runningLogs: data.state.runningLogs ?? [],
    weeklyActivities: data.state.weeklyActivities ?? [],
    transactions: data.state.transactions ?? [],
    fixedCosts: data.state.fixedCosts ?? [],
  };
}

export async function saveUserState(state: AppState): Promise<AppState | null> {
  try {
    const res = await secureApiFetch('/api/data/state', {
      method: 'PUT',
      body: JSON.stringify(state),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { state?: AppState };
    return data.state ?? state;
  } catch {
    return null;
  }
}

export async function logoutSession(): Promise<void> {
  try {
    await secureApiFetch('/api/auth/logout', { method: 'POST' });
  } catch {
    // Ignora falha de rede ao limpar cookies
  }
  if (supabase) {
    await supabase.auth.signOut();
  }
  setClientAuthToken(null);
}

export async function uploadMediaToSupabase(userId: string, file: File): Promise<string | null> {
  if (!supabase) return null;
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `${userId}/${Date.now()}-${safeName}`;
  const { error } = await supabase.storage.from('media').upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) return null;
  const { data } = await supabase.storage.from('media').createSignedUrl(path, 60 * 60 * 24 * 7);
  return data?.signedUrl ?? null;
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Falha ao ler arquivo de imagem.'));
    reader.readAsDataURL(file);
  });
}

export function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}
