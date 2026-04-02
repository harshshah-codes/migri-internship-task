"use client";

import { Bell, Crown, Shield, User, UserPlus, Users } from "lucide-react";
import { useRouter } from "next/navigation";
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

interface Organization {
  id: string;
  name: string;
}

interface Member {
  id: string;
  email: string;
  created_at: string;
}

interface InviteResult {
  email: string;
  defaultPassword: string;
}

const FEATURE_LABELS: Record<string, string> = {
  CREATE_PROJECT: "Create Projects",
  ADD_MEMBER: "Add Team Members",
  VIEW_ANALYTICS: "View Analytics",
  PRIORITY_SUPPORT: "Priority Support",
};

export default function SettingsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [subscription, setSubscription] = useState<SubscriptionData | null>(
    null,
  );
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState("");
  const [inviteResult, setInviteResult] = useState<InviteResult | null>(null);

  const handleUpgrade = () => {
    router.push("/dashboard/settings/payment");
  };

  const fetchData = useCallback(async () => {
    if (!user?.orgId) return;

    try {
      const [subRes, orgRes, membersRes] = await Promise.all([
        fetch(`/api/subscription?orgId=${user.orgId}`),
        fetch(`/api/organization?orgId=${user.orgId}`),
        fetch(`/api/members?orgId=${user.orgId}`),
      ]);

      const subData = await subRes.json();
      const orgData = await orgRes.json();
      const membersData = await membersRes.json();

      if (subData.success) {
        setSubscription(subData.data);
      }
      if (orgData.success) {
        setOrganization(orgData.data);
      }
      if (membersData.success) {
        setMembers(membersData.data || []);
      }
    } catch (error) {
      console.error("Failed to fetch data:", error);
    } finally {
      setIsLoading(false);
    }
  }, [user?.orgId]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.orgId || !inviteEmail) return;

    setInviting(true);
    setInviteError("");

    try {
      const response = await fetch("/api/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail, orgId: user.orgId }),
      });

      const data = await response.json();

      if (!response.ok) {
        setInviteError(data.error || "Failed to invite user");
      } else {
        setInviteResult({
          email: data.data.email,
          defaultPassword: data.data.defaultPassword,
        });
        setInviteEmail("");
        await fetchData();
      }
    } catch (error) {
      setInviteError("An error occurred");
    } finally {
      setInviting(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const projectUsage = subscription?.usage.find(
    (u) => u.key === "PROJECT_COUNT",
  );
  const features = subscription?.features || [];
  const canAddMembers = features.find((f) => f.key === "ADD_MEMBER")?.enabled;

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
              <Input id="orgName" defaultValue={organization?.name || ""} />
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
                    <Button variant="outline" onClick={handleUpgrade}>
                      Upgrade to Pro
                    </Button>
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
              <Users className="h-5 w-5" />
              <CardTitle>Team Members</CardTitle>
            </div>
            <CardDescription>Manage your team members</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {members.length > 0 ? (
              <div className="space-y-2">
                {members.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center justify-between rounded-lg border p-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted">
                        <User className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">{member.email}</p>
                        <p className="text-xs text-muted-foreground">
                          Joined{" "}
                          {new Date(member.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    {member.id === user?.id && (
                      <Badge variant="outline">You</Badge>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No members yet</p>
            )}

            {canAddMembers ? (
              <>
                <form onSubmit={handleInvite} className="mt-4 space-y-2">
                  <div className="flex gap-2">
                    <Input
                      type="email"
                      placeholder="Enter email to invite"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      required
                    />
                    <Button type="submit" disabled={inviting}>
                      <UserPlus className="mr-2 h-4 w-4" />
                      {inviting ? "Inviting..." : "Invite"}
                    </Button>
                  </div>
                  {inviteError && (
                    <p className="text-sm text-destructive">{inviteError}</p>
                  )}
                </form>
                {inviteResult && (
                  <div className="mt-4 rounded-lg border border-green-200 bg-green-50 p-3">
                    <p className="text-sm font-medium text-green-800">
                      User created successfully!
                    </p>
                    <p className="mt-2 text-sm text-green-700">
                      <strong>Email:</strong> {inviteResult.email}
                    </p>
                    <p className="text-sm text-green-700">
                      <strong>Default Password:</strong>{" "}
                      {inviteResult.defaultPassword}
                    </p>
                    <p className="mt-2 text-xs text-green-600">
                      Password shown only for demo. In production, send via
                      secure channel.
                    </p>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="mt-2 text-xs"
                      onClick={() => setInviteResult(null)}
                    >
                      Dismiss
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Upgrade to Pro to add team members
              </p>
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
