"use client";

import { BarChart3, Clock, TrendingUp, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { Header } from "@/components/layout/header";
import { useAuth } from "@/components/shared/auth-provider";
import { FeatureGate } from "@/components/shared/feature-gate";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function AnalyticsPage() {
  const { user } = useAuth();
  const [analyticsEnabled, setAnalyticsEnabled] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState({
    totalProjects: 0,
    teamMembers: 0,
    usagePercentage: 0,
  });

  useEffect(() => {
    async function fetchData() {
      if (!user?.orgId) {
        setIsLoading(false);
        return;
      }

      try {
        const [subRes, membersRes, projectsRes] = await Promise.all([
          fetch(`/api/subscription?orgId=${user.orgId}`),
          fetch(`/api/members?orgId=${user.orgId}`),
          fetch(`/api/projects?orgId=${user.orgId}`),
        ]);

        const subData = await subRes.json();
        const membersData = await membersRes.json();
        const projectsData = await projectsRes.json();

        if (subData.success) {
          const viewAnalytics = subData.data?.features?.find(
            (f: { key: string; enabled: boolean }) =>
              f.key === "VIEW_ANALYTICS",
          );
          setAnalyticsEnabled(viewAnalytics?.enabled || false);

          const usage = subData.data?.usage?.find(
            (u: { key: string }) => u.key === "PROJECT_COUNT",
          );
          if (usage) {
            const percentage = Math.round((usage.used / usage.limit) * 100);
            setStats((prev) => ({
              ...prev,
              usagePercentage: percentage,
            }));
          }
        }

        if (membersData.success) {
          setStats((prev) => ({
            ...prev,
            teamMembers: membersData.data?.length || 0,
          }));
        }

        if (projectsData.success) {
          setStats((prev) => ({
            ...prev,
            totalProjects: projectsData.data?.length || 0,
          }));
        }
      } catch (error) {
        console.error("Failed to fetch data:", error);
      } finally {
        setIsLoading(false);
      }
    }

    fetchData();
  }, [user?.orgId]);

  if (isLoading) {
    return (
      <div className="min-h-screen">
        <Header title="Analytics" subtitle="Loading..." />
        <div className="flex items-center justify-center p-6">
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Header
        title="Analytics"
        subtitle="Insights into your team's performance"
      />

      <div className="p-6 fade-in">
        <FeatureGate
          enabled={analyticsEnabled}
          featureName="Analytics"
          showUpgrade={true}
        >
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">
                    Total Projects
                  </CardTitle>
                  <BarChart3 className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {stats.totalProjects}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {stats.usagePercentage}% of limit used
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">
                    Team Members
                  </CardTitle>
                  <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.teamMembers}</div>
                  <p className="text-xs text-muted-foreground">
                    Active in your org
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">
                    Subscription
                  </CardTitle>
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">PRO</div>
                  <p className="text-xs text-muted-foreground">
                    All features unlocked
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">
                    Quick Actions
                  </CardTitle>
                  <Clock className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {stats.totalProjects > 0 ? "Active" : "None"}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {stats.totalProjects > 0
                      ? "Projects in progress"
                      : "Create a project"}
                  </p>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Plan Usage</CardTitle>
                <CardDescription>
                  Your current subscription usage
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <div className="mb-2 flex items-center justify-between text-sm">
                      <span>Projects</span>
                      <span className="text-muted-foreground">
                        {stats.totalProjects} /{" "}
                        {stats.totalProjects > 5 ? "10" : "2"} used
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-muted">
                      <div
                        className="h-2 rounded-full bg-primary transition-all"
                        style={{
                          width: `${Math.min(stats.usagePercentage, 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Organization Overview</CardTitle>
                <CardDescription>Summary of your workspace</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="rounded-lg border p-4 text-center">
                    <div className="text-3xl font-bold">
                      {stats.totalProjects}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      Projects
                    </div>
                  </div>
                  <div className="rounded-lg border p-4 text-center">
                    <div className="text-3xl font-bold">
                      {stats.teamMembers}
                    </div>
                    <div className="text-sm text-muted-foreground">Members</div>
                  </div>
                  <div className="rounded-lg border p-4 text-center">
                    <div className="text-3xl font-bold">PRO</div>
                    <div className="text-sm text-muted-foreground">Plan</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </FeatureGate>
      </div>
    </div>
  );
}
