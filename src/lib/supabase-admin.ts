import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export function createAdminClient(): SupabaseClient {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  console.log("[Supabase Admin] Init:", {
    url: supabaseUrl ? "set" : "MISSING",
    key: serviceRoleKey ? "set (len=" + serviceRoleKey.length + ")" : "MISSING",
  });

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      `Missing env vars: URL=${!!supabaseUrl}, KEY=${!!serviceRoleKey}`,
    );
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export const supabaseAdmin = createAdminClient();
