import { type NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const orgId = request.nextUrl.searchParams.get("orgId");

  if (!orgId) {
    return NextResponse.json({ error: "Missing orgId" }, { status: 400 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
  };

  try {
    const subResponse = await fetch(
      `${supabaseUrl}/rest/v1/subscriptions?org_id=eq.${orgId}&select=*,plans(*,plan_features(*,features(*)),usage_limits(*))`,
      { headers, cache: "no-store" },
    );

    const usageResponse = await fetch(
      `${supabaseUrl}/rest/v1/usage_tracking?org_id=eq.${orgId}`,
      { headers, cache: "no-store" },
    );

    const subscriptions = await subResponse.json();
    const usageData = await usageResponse.json();

    if (!subResponse.ok) {
      return NextResponse.json(
        { error: subscriptions.message || "Error" },
        { status: subResponse.status },
      );
    }

    if (!subscriptions || subscriptions.length === 0) {
      return NextResponse.json({ success: true, data: null });
    }

    const sub = subscriptions[0];
    const plan = sub.plans;

    const features = (plan?.plan_features || []).map(
      (pf: { enabled: boolean; features: { key: string } }) => ({
        key: pf.features.key,
        enabled: pf.enabled,
      }),
    );

    const usage = (plan?.usage_limits || []).map(
      (limit: { key: string; limit_value: number }) => {
        const used = usageData.find(
          (u: { key: string; used_value: number }) => u.key === limit.key,
        );
        return {
          key: limit.key,
          used: used?.used_value || 0,
          limit: limit.limit_value,
        };
      },
    );

    const result = {
      planName: plan?.name || "FREE",
      status: sub.status,
      currentPeriodEnd: sub.current_period_end,
      features,
      usage,
    };

    return NextResponse.json({ success: true, data: result });
  } catch (e) {
    console.error("[API] Error:", e);
    return NextResponse.json({ error: String(e) });
  }
}
