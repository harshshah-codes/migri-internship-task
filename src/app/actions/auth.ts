"use server";

import { redirect } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { supabaseAdmin } from "@/lib/supabase-admin";

export type AuthResult =
  | { success: true; user: { id: string; email: string; orgId: string } }
  | { success: false; error: string };

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<AuthResult> {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  const { data: userData } = await supabase
    .from("users")
    .select("org_id")
    .eq("id", data.user.id)
    .single();

  return {
    success: true,
    user: {
      id: data.user.id,
      email: data.user.email || email,
      orgId: userData?.org_id || "",
    },
  };
}

export async function signUpWithEmail(
  email: string,
  password: string,
  organizationName: string,
): Promise<AuthResult> {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  if (data.user) {
    console.log("[Auth] Inserting org with admin client...");
    const { data: org, error: orgError } = await supabaseAdmin
      .from("organizations")
      .insert({ name: organizationName })
      .select()
      .single();

    if (orgError || !org) {
      return {
        success: false,
        error: orgError?.message || "Failed to create organization",
      };
    }

    const { error: userError } = await supabaseAdmin.from("users").insert({
      id: data.user.id,
      email: email,
      org_id: org.id,
    });

    if (userError) {
      return { success: false, error: userError.message };
    }

    const { data: freePlan } = await supabaseAdmin
      .from("plans")
      .select("id")
      .eq("name", "FREE")
      .single();

    if (freePlan) {
      await supabaseAdmin.from("subscriptions").insert({
        org_id: org.id,
        plan_id: freePlan.id,
        status: "ACTIVE",
        current_period_end: new Date(
          Date.now() + 30 * 24 * 60 * 60 * 1000,
        ).toISOString(),
      });
    }

    return {
      success: true,
      user: {
        id: data.user.id,
        email: data.user.email || email,
        orgId: org.id,
      },
    };
  }

  return { success: false, error: "Signup failed" };
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
  redirect("/login");
}

export async function getSession() {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.user) {
    return null;
  }

  const { data: userData } = await supabase
    .from("users")
    .select("org_id")
    .eq("id", session.user.id)
    .single();

  return {
    user: {
      id: session.user.id,
      email: session.user.email || "",
      orgId: userData?.org_id || "",
    },
  };
}

export async function getCurrentUser() {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data: userData } = await supabase
    .from("users")
    .select("org_id")
    .eq("id", user.id)
    .single();

  return {
    id: user.id,
    email: user.email || "",
    orgId: userData?.org_id || "",
  };
}
