"use server";

import { checkEntitlement, EntitlementError } from "@/lib/entitlement";
import { supabase } from "@/lib/supabase";

export type SubscriptionInfo = {
  planName: string;
  status: string;
  currentPeriodEnd: string;
  features: {
    key: string;
    enabled: boolean;
  }[];
  usage: {
    key: string;
    used: number;
    limit: number;
  }[];
};

export type GetSubscriptionResult =
  | { success: true; data: SubscriptionInfo }
  | { success: false; error: string };

export async function getSubscription(
  orgId: string,
): Promise<GetSubscriptionResult> {
  try {
    const { data: subscription, error } = await supabase
      .from("subscriptions")
      .select(
        `
        *,
        plans (
          name
        )
      `,
      )
      .eq("org_id", orgId)
      .single();

    if (error || !subscription) {
      return {
        success: false,
        error: "No subscription found",
      };
    }

    const { data: planFeatures } = await supabase
      .from("plan_features")
      .select(
        `
        enabled,
        features (
          key
        )
      `,
      )
      .eq("plan_id", subscription.plan_id);

    const { data: usageLimits } = await supabase
      .from("usage_limits")
      .select("key, limit_value")
      .eq("plan_id", subscription.plan_id);

    const { data: usageTracking } = await supabase
      .from("usage_tracking")
      .select("key, used_value")
      .eq("org_id", orgId);

    const features =
      planFeatures?.map((pf: any) => ({
        key: pf.features.key,
        enabled: pf.enabled,
      })) || [];

    const usage =
      usageLimits?.map((limit: any) => {
        const tracking = usageTracking?.find((u: any) => u.key === limit.key);
        return {
          key: limit.key,
          used: tracking?.used_value || 0,
          limit: limit.limit_value,
        };
      }) || [];

    return {
      success: true,
      data: {
        planName: (subscription.plans as any).name,
        status: subscription.status,
        currentPeriodEnd: subscription.current_period_end,
        features,
        usage,
      },
    };
  } catch {
    return {
      success: false,
      error: "Failed to fetch subscription",
    };
  }
}

export type CheckFeatureResult =
  | { success: true; enabled: boolean }
  | { success: false; error: string };

export async function checkFeature(
  orgId: string,
  featureKey: string,
): Promise<CheckFeatureResult> {
  try {
    await checkEntitlement({
      orgId,
      featureKey,
    });
    return { success: true, enabled: true };
  } catch (error) {
    if (error instanceof EntitlementError) {
      return { success: true, enabled: false };
    }
    return {
      success: false,
      error: "Failed to check feature",
    };
  }
}
