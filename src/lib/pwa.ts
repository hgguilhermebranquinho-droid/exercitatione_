import { API_BASE_URL, supabase } from './supabase';
import { secureApiFetch } from './security';

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  try {
    return await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  } catch {
    return null;
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const output = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; ++i) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

export async function enableDailyStudyPush(): Promise<{ ok: boolean; message: string }> {
  if (!('Notification' in window)) {
    return { ok: false, message: 'Este navegador não suporta notificações.' };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return { ok: false, message: 'Permissão de notificação negada pelo navegador.' };
  }

  const reg = await registerServiceWorker();
  if (!reg) {
    return { ok: true, message: 'Lembretes locais ativados no navegador.' };
  }

  if (!API_BASE_URL || !('pushManager' in reg)) {
    return { ok: true, message: 'Lembrete diário ativado ao abrir o app (Web Push completo requer VAPID).' };
  }

  try {
    const keyRes = await fetch(`${API_BASE_URL}/api/push/public-key`);
    const keyData = (await keyRes.json()) as { enabled: boolean; publicKey: string | null };
    if (!keyData.enabled || !keyData.publicKey) {
      return { ok: true, message: 'Permissão concedida! Configure VAPID_PUBLIC_KEY no servidor para push em segundo plano.' };
    }

    const subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(keyData.publicKey),
    });

    const token = supabase ? (await supabase.auth.getSession()).data.session?.access_token : null;
    await secureApiFetch('/api/push/subscribe', {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: JSON.stringify(subscription.toJSON()),
    });

    return { ok: true, message: 'Notificações Web Push ativadas com sucesso!' };
  } catch {
    return { ok: true, message: 'Lembretes locais ativos (servidor push offline no momento).' };
  }
}

export function showLocalNotification(title: string, body: string) {
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification(title, { body, icon: '/icon.svg' });
    } catch {
      // Alguns navegadores mobile exigem exibir via ServiceWorkerRegistration
    }
  }
}
