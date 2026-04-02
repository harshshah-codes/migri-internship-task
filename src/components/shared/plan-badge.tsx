"use client";

import { Crown } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface PlanBadgeProps {
  plan: string;
}

export function PlanBadge({ plan }: PlanBadgeProps) {
  if (plan === "PRO") {
    return (
      <Badge variant="secondary" className="gap-1 bg-primary/10 text-primary">
        <Crown className="h-3 w-3" />
        Pro
      </Badge>
    );
  }

  return (
    <Badge variant="outline" className="gap-1">
      {plan}
    </Badge>
  );
}
