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
    const response = await fetch(
      `${supabaseUrl}/rest/v1/organizations?id=eq.${orgId}&select=*`,
      { headers, cache: "no-store" },
    );

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        { error: data.message || "Error" },
        { status: response.status },
      );
    }

    if (!data || data.length === 0) {
      return NextResponse.json({ success: true, data: null });
    }

    return NextResponse.json({ success: true, data: data[0] });
  } catch (e) {
    console.error("[API] Error:", e);
    return NextResponse.json({ error: String(e) });
  }
}
