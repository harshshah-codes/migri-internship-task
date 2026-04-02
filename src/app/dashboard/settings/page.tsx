"use client";

import { Bell, Crown, Shield, User } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Header } from "@/components/layout/header";
import { useAuth } from "@/components/shared/auth-provider";
import { PlanBadge } from "@/components/shared/plan-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface SubscriptionData {
  planName: string;
  status: string;
  currentPeriodEnd: string;
  features: { key: string; enabled: boolean }[];
  usage: { key: string; used: number; limit: number }[];
}

const FEATURE_LABELS: Record<string, string> = {
  CREATE_PROJECT: "Create Projects",
  ADD_MEMBER: "Add Team Members",
  VIEW_ANALYTICS: "View Analytics",
  PRIORITY_SUPPORT: "Priority Support",
};

export default function SettingsPage() {
  const { user } = useAuth();
  const [subscription, setSubscription] = useState<SubscriptionData | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(true);

  const fetchSubscription = useCallback(async () => {
    if (!user?.orgId) return;

    try {
      const response = await fetch(`/api/subscription?orgId=${user.orgId}`);
      const data = await response.json();
      if (data.success) {
        setSubscription(data.data);
      }
    } catch (error) {
      console.error("Failed to fetch subscription:", error);
    } finally {
      setIsLoading(false);
    }
  }, [user?.orgId]);

  useEffect(() => {
    fetchSubscription();
  }, [fetchSubscription]);

  const projectUsage = subscription?.usage.find(
    (u) => u.key === "PROJECT_COUNT",
  );
  const features = subscription?.features || [];

  return (
    <div className="min-h-screen">
      <Header title="Settings" subtitle="Manage your workspace preferences" />

      <div className="p-6 fade-in space-y-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <User className="h-5 w-5" />
              <CardTitle>Organization</CardTitle>
            </div>
            <CardDescription>Manage your organization details</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="orgName">Organization Name</Label>
              <Input id="orgName" defaultValue="My Organization" />
            </div>
            <div className="flex justify-end">
              <Button>Save Changes</Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Crown className="h-5 w-5" />
              <CardTitle>Subscription</CardTitle>
            </div>
            <CardDescription>
              Manage your subscription and billing
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <p className="text-muted-foreground">Loading subscription...</p>
              </div>
            ) : subscription ? (
              <>
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                      <Crown className="h-6 w-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold">
                          {subscription.planName} Plan
                        </h3>
                        <PlanBadge plan={subscription.planName} />
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {projectUsage
                          ? `${projectUsage.used}/${projectUsage.limit} projects used`
                          : "Loading usage..."}
                      </p>
                    </div>
                  </div>
                  {subscription.planName !== "PRO" && (
                    <Button variant="outline">Upgrade to Pro</Button>
                  )}
                </div>

                <div className="mt-4 rounded-lg border p-4">
                  <h4 className="font-medium">Plan Features</h4>
                  <ul className="mt-2 space-y-2 text-sm text-muted-foreground">
                    {features.length > 0 ? (
                      features.map((feature) => (
                        <li
                          key={feature.key}
                          className={`flex items-center gap-2 ${
                            !feature.enabled ? "opacity-50" : ""
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              feature.enabled ? "bg-green-500" : "bg-red-500"
                            }`}
                          />
                          {FEATURE_LABELS[feature.key] || feature.key}
                        </li>
                      ))
                    ) : (
                      <>
                        <li className="flex items-center gap-2">
                          <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
                          Create Projects
                        </li>
                        <li className="flex items-center gap-2 opacity-50">
                          <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                          Add Team Members
                        </li>
                        <li className="flex items-center gap-2 opacity-50">
                          <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                          View Analytics
                        </li>
                      </>
                    )}
                  </ul>
                </div>
              </>
            ) : (
              <div className="flex items-center justify-center py-8">
                <p className="text-muted-foreground">
                  No subscription found. Contact support.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              <CardTitle>Security</CardTitle>
            </div>
            <CardDescription>
              Manage security settings for your workspace
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Two-Factor Authentication</p>
                <p className="text-sm text-muted-foreground">
                  Add an extra layer of security to your account
                </p>
              </div>
              <Button variant="outline">Enable</Button>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Session Management</p>
                <p className="text-sm text-muted-foreground">
                  View and manage your active sessions
                </p>
              </div>
              <Button variant="outline">Manage</Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              <CardTitle>Notifications</CardTitle>
            </div>
            <CardDescription>
              Configure how you receive notifications
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Email Notifications</p>
                <p className="text-sm text-muted-foreground">
                  Receive updates about your projects via email
                </p>
              </div>
              <Badge>Enabled</Badge>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Push Notifications</p>
                <p className="text-sm text-muted-foreground">
                  Get instant updates on your device
                </p>
              </div>
              <Badge variant="outline">Disabled</Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
