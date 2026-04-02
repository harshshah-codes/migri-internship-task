"use client";

import { Sidebar } from "@/components/layout/sidebar";
import { SIDEBAR_WIDTH } from "@/lib/constants";

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      <main
        className="transition-opacity duration-200"
        style={{ marginLeft: SIDEBAR_WIDTH }}
      >
        {children}
      </main>
    </div>
  );
}
