import { OfflineQueueItem } from '@/types';
import { safeJsonParse } from './utils';

const STATE_KEY = 'krishna_shop_manager_state_v1';
const QUEUE_KEY = 'krishna_shop_offline_queue_v1';
const SESSION_KEY = 'krishna_shop_session_v1';
const LANG_KEY = 'krishna_shop_lang_v1';

export function loadPersistedState<T>(fallback: T): T {
  try {
    return safeJsonParse<T>(localStorage.getItem(STATE_KEY), fallback);
  } catch {
    return fallback;
  }
}

export function savePersistedState<T>(state: T): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('Could not persist local state (storage quota may be full):', err);
  }
}

export function loadOfflineQueue(): OfflineQueueItem[] {
  try {
    return safeJsonParse<OfflineQueueItem[]>(localStorage.getItem(QUEUE_KEY), []);
  } catch {
    return [];
  }
}

export function saveOfflineQueue(queue: OfflineQueueItem[]): void {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // ignore
  }
}

export function loadSavedUserId(): string | null {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function saveUserId(userId: string | null): void {
  try {
    if (userId) localStorage.setItem(SESSION_KEY, userId);
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export function loadSavedLanguage(): string {
  try {
    return localStorage.getItem(LANG_KEY) || 'en';
  } catch {
    return 'en';
  }
}

export function saveLanguage(lang: string): void {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // ignore
  }
}

export function clearPersistedState(): void {
  try {
    localStorage.removeItem(STATE_KEY);
    localStorage.removeItem(QUEUE_KEY);
  } catch {
    // ignore
  }
}
