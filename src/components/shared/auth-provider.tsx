"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { signUpWithEmail } from "@/app/actions/auth";
import { syncClient } from "@/lib/sync-service";

interface User {
  id: string;
  email: string;
  orgId: string;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (
    email: string,
    password: string,
    organizationName: string,
  ) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  const fetchUserOrg = useCallback(async (userId: string): Promise<string> => {
    try {
      const { data } = await syncClient
        .from("users")
        .select("org_id")
        .eq("id", userId)
        .maybeSingle();
      return data?.org_id || "";
    } catch {
      return "";
    }
  }, []);

  useEffect(() => {
    const initAuth = async () => {
      try {
        // Use getUser() to validate session with server
        const {
          data: { user: authUser },
          error: authError,
        } = await syncClient.auth.getUser();

        if (authError || !authUser) {
          // Session invalid or expired
          await syncClient.auth.signOut();
          setUser(null);
          setIsLoading(false);
          return;
        }

        setUser({
          id: authUser.id,
          email: authUser.email || "",
          orgId: "",
        });

        // Fetch org_id
        const orgId = await fetchUserOrg(authUser.id);
        setUser((prev) => (prev ? { ...prev, orgId } : null));
      } catch (error) {
        console.error("Auth init error:", error);
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    };

    initAuth();

    const {
      data: { subscription },
    } = syncClient.auth.onAuthStateChange(async (_event, session) => {
      if (session?.user) {
        setUser({
          id: session.user.id,
          email: session.user.email || "",
          orgId: "",
        });

        const orgId = await fetchUserOrg(session.user.id);
        setUser((prev) => (prev ? { ...prev, orgId } : null));
      } else {
        setUser(null);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [fetchUserOrg]);

  const signIn = async (email: string, password: string) => {
    try {
      const { data, error } = await syncClient.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        return { error: error.message };
      }

      if (data.user) {
        setUser({
          id: data.user.id,
          email: data.user.email || "",
          orgId: "",
        });

        // Fetch org_id and then redirect
        fetchUserOrg(data.user.id).then((orgId) => {
          setUser((prev) => (prev ? { ...prev, orgId } : null));
          window.location.href = "/dashboard";
        });
        return {};
      }

      return { error: "Sign in failed" };
    } catch (err) {
      console.error("Sign in error:", err);
      return { error: "An unexpected error occurred" };
    }
  };

  const signUp = async (
    email: string,
    password: string,
    organizationName: string,
  ) => {
    const result = await signUpWithEmail(email, password, organizationName);

    if (result.success) {
      setUser(result.user);
      // Give a small delay for state to settle, then redirect
      setTimeout(() => {
        window.location.href = "/dashboard";
      }, 100);
      return {};
    }

    return { error: result.error };
  };

  const signOut = async () => {
    try {
      await syncClient.auth.signOut();
    } catch (err) {
      console.error("Sign out error:", err);
    }
    setUser(null);
    router.push("/login");
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
