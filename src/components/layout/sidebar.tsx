"use client";

import {
  BarChart3,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Moon,
  Settings,
  Sparkles,
  Sun,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/shared/auth-provider";
import { PlanBadge } from "@/components/shared/plan-badge";
import { useTheme } from "@/components/shared/theme-provider";
import { Button } from "@/components/ui/button";
import { SIDEBAR_WIDTH } from "@/lib/constants";
import { cn } from "@/lib/utils";

const navItems = [
  {
    title: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    title: "Projects",
    href: "/dashboard/projects",
    icon: FolderKanban,
  },
  {
    title: "Analytics",
    href: "/dashboard/analytics",
    icon: BarChart3,
  },
  {
    title: "Settings",
    href: "/dashboard/settings",
    icon: Settings,
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const { user, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [planName, setPlanName] = useState<string>("FREE");

  const fetchPlan = useCallback(async () => {
    if (!user?.orgId) return;

    try {
      const response = await fetch(`/api/subscription?orgId=${user.orgId}`);
      const data = await response.json();
      if (data.success) {
        setPlanName(data.data.planName);
      }
    } catch (error) {
      console.error("Failed to fetch plan:", error);
    }
  }, [user?.orgId]);

  useEffect(() => {
    fetchPlan();
  }, [fetchPlan]);

  return (
    <aside
      className="fixed left-0 top-0 z-40 h-screen border-r bg-card"
      style={{ width: SIDEBAR_WIDTH }}
    >
      <div className="flex h-full flex-col">
        <div className="flex h-16 items-center justify-between gap-2 border-b px-6">
          <div className="flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-primary" />
            <span className="font-bold text-lg">FlowPilot</span>
          </div>
          <div className="flex items-center gap-2">
            <PlanBadge plan={planName} />
            <Button variant="ghost" size="icon" onClick={toggleTheme}>
              {theme === "light" ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href));

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-all duration-200",
                  "hover:bg-muted/50",
                  isActive ? "bg-muted font-semibold" : "text-muted-foreground",
                )}
              >
                <Icon className="h-[18px] w-[18px]" />
                {item.title}
              </Link>
            );
          })}
        </nav>

        <div className="border-t p-4 space-y-3">
          <div className="rounded-lg bg-muted/50 p-4">
            <p className="text-xs font-medium text-muted-foreground">
              Signed in as
            </p>
            <p className="mt-1 text-sm font-medium truncate">
              {user?.email || "Loading..."}
            </p>
          </div>
          <Button
            variant="outline"
            className="w-full justify-start gap-2"
            onClick={() => signOut()}
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </Button>
        </div>
      </div>
    </aside>
  );
}
