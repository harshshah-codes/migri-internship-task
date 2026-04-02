import { type NextRequest, NextResponse } from "next/server";
import { checkEntitlement, EntitlementError } from "@/lib/entitlement";

interface EntitlementCheckParams {
  orgId: string;
  featureKey: string;
  usageKey?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body: EntitlementCheckParams = await request.json();
    const { orgId, featureKey, usageKey } = body;

    if (!orgId || !featureKey) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 },
      );
    }

    const result = await checkEntitlement({
      orgId,
      featureKey,
      usageKey,
    });

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof EntitlementError) {
      return NextResponse.json(
        { error: error.code },
        { status: error.statusCode },
      );
    }

    console.error("Entitlement check error:", error);
    return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
  }
}
