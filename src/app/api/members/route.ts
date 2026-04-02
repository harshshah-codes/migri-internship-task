import { type NextRequest, NextResponse } from "next/server";
import { FEATURES } from "@/lib/constants";
import { checkEntitlement, EntitlementError } from "@/lib/entitlement";

export async function POST(request: NextRequest) {
  const { email, orgId } = await request.json();

  if (!email || !orgId) {
    return NextResponse.json(
      { error: "Missing email or orgId" },
      { status: 400 },
    );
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
    // Check if ADD_MEMBER feature is enabled
    await checkEntitlement({
      orgId,
      featureKey: FEATURES.ADD_MEMBER,
    });
  } catch (error) {
    if (error instanceof EntitlementError) {
      return NextResponse.json({ error: error.code }, { status: 403 });
    }
    return NextResponse.json(
      { error: "Feature check failed" },
      { status: 500 },
    );
  }

  try {
    // Check if user already exists in this org
    const existingRes = await fetch(
      `${supabaseUrl}/rest/v1/users?email=eq.${encodeURIComponent(email)}&org_id=eq.${orgId}&select=id`,
      { headers },
    );
    const existing = await existingRes.json();

    if (existing && existing.length > 0) {
      return NextResponse.json(
        { error: "User is already a member of this organization" },
        { status: 400 },
      );
    }

    // Create a placeholder user (they need to sign up first)
    // In production, you'd send an invite email
    const newUserId = crypto.randomUUID();

    const inviteRes = await fetch(`${supabaseUrl}/rest/v1/users`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        id: newUserId,
        email,
        org_id: orgId,
      }),
    });

    const inviteData = await inviteRes.json();

    if (!inviteRes.ok) {
      return NextResponse.json(
        { error: inviteData.message || "Failed to invite user" },
        { status: 400 },
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        id: newUserId,
        email,
        message: `Invitation sent to ${email}. They need to sign up to join.`,
      },
    });
  } catch (e) {
    console.error("[API] Invite error:", e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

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
    const response = await fetch(
      `${supabaseUrl}/rest/v1/users?org_id=eq.${orgId}&select=*`,
      { headers },
    );

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        { error: data.message },
        { status: response.status },
      );
    }

    return NextResponse.json({ success: true, data });
  } catch (e) {
    console.error("[API] Error:", e);
    return NextResponse.json({ error: String(e) });
  }
}
