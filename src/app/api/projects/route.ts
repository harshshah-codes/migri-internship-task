import { type NextRequest, NextResponse } from "next/server";
import { FEATURES, USAGE_KEYS } from "@/lib/constants";
import {
  checkEntitlement,
  EntitlementError,
  incrementUsage,
} from "@/lib/entitlement";
import { createAdminClient } from "@/lib/supabase-admin";

function toArray(data: any) {
  return Array.isArray(data) ? data : [];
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
    const projectsRes = await fetch(
      `${supabaseUrl}/rest/v1/projects?org_id=eq.${orgId}&select=*&order=created_at.desc`,
      { headers },
    );
    const projects = toArray(await projectsRes.json());

    if (!projectsRes.ok) {
      return NextResponse.json({
        error: "Permission denied",
        details: projects,
      });
    }

    return NextResponse.json({
      success: true,
      data: projects.map((p: any) => ({
        ...p,
        taskCount: 0,
        memberCount: 0,
      })),
    });
  } catch (e) {
    console.error("[API] Error:", e);
    return NextResponse.json({ error: String(e) });
  }
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { name, description, orgId } = body;

  if (!name || !orgId) {
    return NextResponse.json(
      { error: "Missing required fields" },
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
    // Check entitlement and usage limit
    await checkEntitlement({
      orgId,
      featureKey: FEATURES.CREATE_PROJECT,
      usageKey: USAGE_KEYS.PROJECT_COUNT,
    });

    // Create project
    const createRes = await fetch(`${supabaseUrl}/rest/v1/projects`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        name,
        description: description || null,
        org_id: orgId,
      }),
    });

    const project = await createRes.json();

    if (!createRes.ok) {
      return NextResponse.json(
        { error: "Failed to create project", details: project },
        { status: 400 },
      );
    }

    // Increment usage
    try {
      await incrementUsage(orgId, USAGE_KEYS.PROJECT_COUNT);
    } catch (usageError) {
      console.error("Failed to increment usage:", usageError);
    }

    return NextResponse.json(
      {
        success: true,
        data: Array.isArray(project) ? project[0] : project,
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof EntitlementError) {
      return NextResponse.json({ error: error.code }, { status: 403 });
    }
    console.error("[API] Error:", error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const projectId = request.nextUrl.searchParams.get("projectId");
  const orgId = request.nextUrl.searchParams.get("orgId");

  if (!projectId || !orgId) {
    return NextResponse.json(
      { error: "Missing projectId or orgId" },
      { status: 400 },
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
  };

  try {
    const deleteRes = await fetch(
      `${supabaseUrl}/rest/v1/projects?id=eq.${projectId}&org_id=eq.${orgId}`,
      { method: "DELETE", headers },
    );

    if (!deleteRes.ok) {
      return NextResponse.json(
        { error: "Failed to delete project" },
        { status: 400 },
      );
    }

    return NextResponse.json({ success: true });
  } catch (e) {
    console.error("[API] Error:", e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
