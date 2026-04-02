"use client";

import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

export const syncClient = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

type SyncCallback<T> = (data: T) => void;

interface SyncSubscription {
  unsubscribe: () => void;
}

class SyncService {
  private subscriptions: Map<string, SyncSubscription> = new Map();

  subscribe<T>(
    channel: string,
    table: string,
    callback: SyncCallback<T>,
    filter?: { column: string; value: string },
  ): () => void {
    const fullChannelName = `${channel}:${table}:${filter?.column || "all"}:${filter?.value || "all"}`;

    if (this.subscriptions.has(fullChannelName)) {
      return this.subscriptions.get(fullChannelName)?.unsubscribe ?? (() => {});
    }

    const query = syncClient.channel(fullChannelName).on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table,
        filter: filter ? `${filter.column}=eq.${filter.value}` : undefined,
      },
      (payload) => {
        callback(payload.new as T);
      },
    );

    query.subscribe();

    this.subscriptions.set(fullChannelName, {
      unsubscribe: () => {
        syncClient.removeChannel(syncClient.channel(fullChannelName));
        this.subscriptions.delete(fullChannelName);
      },
    });

    return () => {
      this.subscriptions.get(fullChannelName)?.unsubscribe();
    };
  }

  unsubscribe(channel: string): void {
    const toRemove: string[] = [];
    for (const [key] of this.subscriptions) {
      if (key.startsWith(channel)) {
        this.subscriptions.get(key)?.unsubscribe();
        toRemove.push(key);
      }
    }
    for (const key of toRemove) {
      this.subscriptions.delete(key);
    }
  }

  unsubscribeAll(): void {
    for (const sub of this.subscriptions.values()) {
      sub.unsubscribe();
    }
    this.subscriptions.clear();
  }
}

export const syncService = new SyncService();

export async function syncData<T>(
  table: string,
  orgId: string,
  options?: {
    select?: string;
    order?: { column: string; ascending?: boolean };
    limit?: number;
  },
) {
  let query = syncClient
    .from(table)
    .select(options?.select || "*")
    .eq("org_id", orgId);

  if (options?.order) {
    query = query.order(options.order.column, {
      ascending: options.order.ascending ?? false,
    });
  }

  if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Sync error: ${error.message}`);
  }

  return data as T[];
}

export async function syncInsert<T>(
  table: string,
  record: Omit<T, "id" | "created_at"> & { org_id?: string },
) {
  const { data, error } = await syncClient
    .from(table)
    .insert(record as any)
    .select()
    .single();

  if (error) {
    throw new Error(`Insert error: ${error.message}`);
  }

  return data as T;
}

export async function syncUpdate<T>(
  table: string,
  id: string,
  updates: Partial<T>,
) {
  const { data, error } = await syncClient
    .from(table)
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    throw new Error(`Update error: ${error.message}`);
  }

  return data as T;
}

export async function syncDelete(table: string, id: string) {
  const { error } = await syncClient.from(table).delete().eq("id", id);

  if (error) {
    throw new Error(`Delete error: ${error.message}`);
  }
}

export function useSyncSubscription<T>(
  channel: string,
  table: string,
  callback: SyncCallback<T>,
  orgId: string,
) {
  const subscribe = () => {
    return syncService.subscribe<T>(channel, table, callback, {
      column: "org_id",
      value: orgId,
    });
  };

  return { subscribe };
}
