import { SUBSCRIPTION_STATUS } from "./constants";
import { supabaseAdmin } from "./supabase-admin";

export class EntitlementError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode: number = 403,
  ) {
    super(message);
    this.name = "EntitlementError";
  }
}

interface CheckEntitlementParams {
  orgId: string;
  featureKey: string;
  usageKey?: string;
}

export async function checkEntitlement({
  orgId,
  featureKey,
  usageKey,
}: CheckEntitlementParams): Promise<void> {
  const { data: subscription, error: subError } = await supabaseAdmin
    .from("subscriptions")
    .select("*, plans(*, plan_features(*, features(*)), usage_limits(*))")
    .eq("org_id", orgId)
    .eq("status", SUBSCRIPTION_STATUS.ACTIVE)
    .maybeSingle();

  if ((subError && subError.code !== "PGRST116") || !subscription) {
    throw new EntitlementError(
      "No active subscription found",
      "NO_ACTIVE_SUBSCRIPTION",
    );
  }

  const plan = subscription.plans;

  const feature = plan?.plan_features?.find(
    (pf: { features: { key: string } }) => pf.features.key === featureKey,
  );

  if (!feature) {
    throw new EntitlementError("Feature not found", "FEATURE_NOT_FOUND");
  }

  if (!feature.enabled) {
    throw new EntitlementError(
      "Feature not available on your plan",
      "FEATURE_NOT_AVAILABLE",
      403,
    );
  }

  if (usageKey) {
    const { data: usageTracking } = await supabaseAdmin
      .from("usage_tracking")
      .select("used_value")
      .eq("org_id", orgId)
      .eq("key", usageKey)
      .maybeSingle();

    const usageLimit = plan?.usage_limits?.find(
      (ul: { key: string }) => ul.key === usageKey,
    );

    if (!usageLimit) {
      throw new EntitlementError(
        "Usage limit configuration error",
        "LIMIT_CONFIG_ERROR",
      );
    }

    const currentUsage = usageTracking?.used_value || 0;

    if (currentUsage >= usageLimit.limit_value) {
      throw new EntitlementError(
        "Usage limit exceeded",
        "USAGE_LIMIT_EXCEEDED",
        403,
      );
    }
  }
}

export async function incrementUsage(orgId: string, usageKey: string) {
  const { data, error } = await supabaseAdmin.rpc("increment_usage", {
    p_org_id: orgId,
    p_key: usageKey,
  });

  if (error) {
    console.error("incrementUsage error:", error);
    throw new Error(`Failed to increment usage: ${error.message}`);
  }

  return data;
}
