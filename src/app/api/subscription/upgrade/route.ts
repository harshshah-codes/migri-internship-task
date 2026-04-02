import { type NextRequest, NextResponse } from "next/server";

const PRO_PLAN_ID = "00000000-0000-0000-0000-000000000002";

export async function POST(request: NextRequest) {
  const { orgId } = await request.json();

  if (!orgId) {
    return NextResponse.json({ error: "Missing orgId" }, { status: 400 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    "Content-Type": "application/json",
    Prefer: "return=representation",
  };

  try {
    // Get current subscription
    const subRes = await fetch(
      `${supabaseUrl}/rest/v1/subscriptions?org_id=eq.${orgId}&select=*`,
      { headers },
    );
    const subscriptions = await subRes.json();

    if (!subscriptions || subscriptions.length === 0) {
      // Create new PRO subscription
      const createRes = await fetch(`${supabaseUrl}/rest/v1/subscriptions`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          org_id: orgId,
          plan_id: PRO_PLAN_ID,
          status: "ACTIVE",
          current_period_end: new Date(
            Date.now() + 30 * 24 * 60 * 60 * 1000,
          ).toISOString(),
        }),
      });

      if (!createRes.ok) {
        const err = await createRes.json();
        return NextResponse.json({ error: err.message }, { status: 400 });
      }

      return NextResponse.json({ success: true, message: "Upgraded to PRO" });
    }

    // Update existing subscription to PRO
    const currentSub = subscriptions[0];
    const updateRes = await fetch(
      `${supabaseUrl}/rest/v1/subscriptions?id=eq.${currentSub.id}`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          plan_id: PRO_PLAN_ID,
          status: "ACTIVE",
          current_period_end: new Date(
            Date.now() + 30 * 24 * 60 * 60 * 1000,
          ).toISOString(),
        }),
      },
    );

    if (!updateRes.ok) {
      const err = await updateRes.json();
      return NextResponse.json({ error: err.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: "Upgraded to PRO" });
  } catch (e) {
    console.error("[API] Upgrade error:", e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
