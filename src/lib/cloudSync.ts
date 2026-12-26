import { isSupabaseConfigured, supabase } from './supabase';

export const CLOUD_WORKSPACE_ID = 'krishna-main';

export type CloudSyncStatus = 'local' | 'connecting' | 'syncing' | 'synced' | 'offline' | 'error';

export interface CloudSnapshot<T> {
  state_data: T;
  version: number;
  updated_at: string;
  updated_by?: string | null;
}

export async function pullCloudState<T>(): Promise<CloudSnapshot<T> | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase
    .from('shop_app_state')
    .select('state_data, version, updated_at, updated_by')
    .eq('id', CLOUD_WORKSPACE_ID)
    .maybeSingle();
  if (error) {
    console.warn('Supabase pull error:', error.message);
    throw error;
  }
  if (!data || !data.state_data || typeof data.state_data !== 'object') return null;
  return data as CloudSnapshot<T>;
}

export async function pushCloudState<T>(
  stateData: T,
  updatedBy: string,
  version: number
): Promise<CloudSnapshot<T> | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('shop_app_state')
    .upsert(
      {
        id: CLOUD_WORKSPACE_ID,
        state_data: stateData,
        version,
        updated_by: updatedBy,
        updated_at: now
      },
      { onConflict: 'id' }
    )
    .select('state_data, version, updated_at, updated_by')
    .single();
  if (error) {
    console.warn('Supabase push error:', error.message);
    throw error;
  }
  return data as CloudSnapshot<T>;
}

export function subscribeToCloudState<T>(onRemoteChange: (snapshot: CloudSnapshot<T>) => void): () => void {
  if (!isSupabaseConfigured || !supabase) return () => {};
  const channel = supabase
    .channel(`shop-state-${CLOUD_WORKSPACE_ID}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'shop_app_state',
        filter: `id=eq.${CLOUD_WORKSPACE_ID}`
      },
      (payload) => {
        const row = payload.new as CloudSnapshot<T> | undefined;
        if (row && row.state_data && typeof row.state_data === 'object') {
          onRemoteChange(row);
        }
      }
    )
    .subscribe();

  return () => {
    supabase?.removeChannel(channel).catch(() => {});
  };
}
