import { createClient, type SupabaseClient } from "@supabase/supabase-js";

function createSupabaseClient(): SupabaseClient {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    console.warn(
      "Supabase environment variables not set. Using placeholder client.",
    );
    return createClient("https://placeholder.supabase.co", "placeholder-key");
  }

  return createClient(supabaseUrl, supabaseAnonKey);
}

// Client-side Supabase (uses anon key, RLS applies)
declare global {
  // eslint-disable-next-line no-var
  var __supabaseClient: SupabaseClient | undefined;
}

if (!globalThis.__supabaseClient) {
  globalThis.__supabaseClient = createSupabaseClient();
}
export const supabase: SupabaseClient = globalThis.__supabaseClient;

// Server-side Supabase (uses service role key, bypasses RLS)
function createServerSupabaseClient(): SupabaseClient {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  console.log("[Supabase] Server client init:", {
    url: supabaseUrl ? "set" : "missing",
    key: serviceRoleKey ? "set" : "missing",
  });

  if (!supabaseUrl || !serviceRoleKey) {
    console.error("SUPABASE_SERVICE_ROLE_KEY not set!");
    return createClient("https://placeholder.supabase.co", "placeholder-key");
  }

  return createClient(supabaseUrl, serviceRoleKey);
}

declare global {
  // eslint-disable-next-line no-var
  var __supabaseServerClient: SupabaseClient | undefined;
}

if (!globalThis.__supabaseServerClient) {
  globalThis.__supabaseServerClient = createServerSupabaseClient();
}
export const supabaseServer: SupabaseClient = globalThis.__supabaseServerClient;

export type Database = {
  public: {
    Tables: {
      organizations: {
        Row: {
          id: string;
          name: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          created_at?: string;
        };
        Update: {
          name?: string;
        };
      };
      users: {
        Row: {
          id: string;
          email: string;
          org_id: string;
        };
        Insert: {
          id?: string;
          email: string;
          org_id: string;
        };
        Update: {
          email?: string;
          org_id?: string;
        };
      };
      plans: {
        Row: {
          id: string;
          name: string;
        };
        Insert: {
          id?: string;
          name: string;
        };
        Update: {
          name?: string;
        };
      };
      features: {
        Row: {
          id: string;
          key: string;
        };
        Insert: {
          id?: string;
          key: string;
        };
        Update: {
          key?: string;
        };
      };
      plan_features: {
        Row: {
          id: string;
          plan_id: string;
          feature_id: string;
          enabled: boolean;
        };
        Insert: {
          id?: string;
          plan_id: string;
          feature_id: string;
          enabled?: boolean;
        };
        Update: {
          enabled?: boolean;
        };
      };
      subscriptions: {
        Row: {
          id: string;
          org_id: string;
          plan_id: string;
          status: "ACTIVE" | "EXPIRED";
          current_period_end: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          plan_id: string;
          status?: "ACTIVE" | "EXPIRED";
          current_period_end: string;
        };
        Update: {
          status?: "ACTIVE" | "EXPIRED";
          current_period_end?: string;
        };
      };
      usage_limits: {
        Row: {
          id: string;
          plan_id: string;
          key: string;
          limit_value: number;
        };
        Insert: {
          id?: string;
          plan_id: string;
          key: string;
          limit_value: number;
        };
        Update: {
          limit_value?: number;
        };
      };
      usage_tracking: {
        Row: {
          id: string;
          org_id: string;
          key: string;
          used_value: number;
        };
        Insert: {
          id?: string;
          org_id: string;
          key: string;
          used_value?: number;
        };
        Update: {
          used_value?: number;
        };
      };
      projects: {
        Row: {
          id: string;
          name: string;
          org_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          org_id: string;
          created_at?: string;
        };
        Update: {
          name?: string;
        };
      };
    };
  };
};
