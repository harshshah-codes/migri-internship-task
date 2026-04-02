"use client";

import { Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

interface FeatureGateProps {
  children: React.ReactNode;
  enabled: boolean;
  featureName: string;
  showUpgrade?: boolean;
  upgradeHref?: string;
}

export function FeatureGate({
  children,
  enabled,
  featureName,
  showUpgrade = true,
  upgradeHref = "/dashboard/settings",
}: FeatureGateProps) {
  const router = useRouter();

  if (enabled) {
    return <>{children}</>;
  }

  if (!showUpgrade) {
    return null;
  }

  const handleUpgrade = () => {
    router.push(upgradeHref);
  };

  return (
    <div className="flex min-h-[400px] flex-col items-center justify-center rounded-xl border bg-card p-8 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
        <Lock className="h-8 w-8 text-muted-foreground" />
      </div>
      <h3 className="mb-2 text-xl font-semibold">Upgrade to Pro</h3>
      <p className="mb-6 max-w-sm text-sm text-muted-foreground">
        The {featureName} feature is not available on your current plan. Upgrade
        to Pro to unlock all features.
      </p>
      <Button onClick={handleUpgrade} size="lg">
        Upgrade Now
      </Button>
    </div>
  );
}
