"use server";

import { revalidatePath } from "next/cache";
import { FEATURES, USAGE_KEYS } from "@/lib/constants";
import {
  checkEntitlement,
  EntitlementError,
  incrementUsage,
} from "@/lib/entitlement";
import { supabaseAdmin } from "@/lib/supabase-admin";

export type CreateProjectResult =
  | { success: true; data: { id: string; name: string; created_at: string } }
  | { success: false; error: string; code: string };

export async function createProject(
  orgId: string,
  name: string,
): Promise<CreateProjectResult> {
  try {
    await checkEntitlement({
      orgId,
      featureKey: FEATURES.CREATE_PROJECT,
      usageKey: USAGE_KEYS.PROJECT_COUNT,
    });

    const { data: project, error } = await supabaseAdmin
      .from("projects")
      .insert({
        name,
        org_id: orgId,
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    // Increment usage (don't fail project creation if this fails)
    try {
      await incrementUsage(orgId, USAGE_KEYS.PROJECT_COUNT);
    } catch (usageError) {
      console.error("Failed to increment usage:", usageError);
    }

    revalidatePath("/dashboard/projects");
    revalidatePath("/dashboard");

    return {
      success: true,
      data: {
        id: project.id,
        name: project.name,
        created_at: project.created_at,
      },
    };
  } catch (error) {
    if (error instanceof EntitlementError) {
      return {
        success: false,
        error: error.message,
        code: error.code,
      };
    }

    return {
      success: false,
      error: "Failed to create project",
      code: "CREATE_ERROR",
    };
  }
}

export type GetProjectsResult =
  | {
      success: true;
      data: Array<{ id: string; name: string; created_at: string }>;
    }
  | { success: false; error: string };

export async function getProjects(orgId: string): Promise<GetProjectsResult> {
  try {
    const { data: projects, error } = await supabaseAdmin
      .from("projects")
      .select("id, name, created_at")
      .eq("org_id", orgId)
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    return {
      success: true,
      data: projects || [],
    };
  } catch {
    return {
      success: false,
      error: "Failed to fetch projects",
    };
  }
}

export type DeleteProjectResult =
  | { success: true }
  | { success: false; error: string };

export async function deleteProject(
  orgId: string,
  projectId: string,
): Promise<DeleteProjectResult> {
  try {
    const { error } = await supabaseAdmin
      .from("projects")
      .delete()
      .eq("id", projectId)
      .eq("org_id", orgId);

    if (error) {
      throw error;
    }

    revalidatePath("/dashboard/projects");
    revalidatePath("/dashboard");

    return { success: true };
  } catch {
    return {
      success: false,
      error: "Failed to delete project",
    };
  }
}
