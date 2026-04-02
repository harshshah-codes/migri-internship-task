import { type NextRequest, NextResponse } from "next/server";
import { FEATURES } from "@/lib/constants";
import { checkEntitlement, EntitlementError } from "@/lib/entitlement";

function generatePassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  let password = "";
  for (let i = 0; i < 12; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
}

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

    const defaultPassword = generatePassword();

    const authRes = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email,
        password: defaultPassword,
        email_confirm: true,
        user_metadata: { org_id: orgId },
      }),
    });

    const authData = await authRes.json();

    if (!authRes.ok) {
      return NextResponse.json(
        { error: authData.msg || authData.message || "Failed to create user" },
        { status: 400 },
      );
    }

    const userRes = await fetch(`${supabaseUrl}/rest/v1/users`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        id: authData.id,
        email,
        org_id: orgId,
      }),
    });

    if (!userRes.ok) {
      await fetch(`${supabaseUrl}/auth/v1/admin/users/${authData.id}`, {
        method: "DELETE",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
      });
      return NextResponse.json(
        { error: "Failed to create user record" },
        { status: 400 },
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        id: authData.id,
        email,
        defaultPassword,
        message: `User created. Share the default password securely with ${email}`,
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
