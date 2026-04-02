export const FEATURES = {
  CREATE_PROJECT: "CREATE_PROJECT",
  ADD_MEMBER: "ADD_MEMBER",
  VIEW_ANALYTICS: "VIEW_ANALYTICS",
  PRIORITY_SUPPORT: "PRIORITY_SUPPORT",
} as const;

export const PLANS = {
  FREE: "FREE",
  PRO: "PRO",
} as const;

export const SUBSCRIPTION_STATUS = {
  ACTIVE: "ACTIVE",
  EXPIRED: "EXPIRED",
} as const;

export const USAGE_KEYS = {
  PROJECT_COUNT: "PROJECT_COUNT",
} as const;

export const PLAN_LIMITS = {
  FREE: {
    PROJECT_COUNT: 2,
  },
  PRO: {
    PROJECT_COUNT: 10,
  },
} as const;

export const SIDEBAR_WIDTH = "240px";
export const HEADER_HEIGHT = "64px";
export const PADDING = "24px";
export const GAP = "16px";
export const BORDER_RADIUS = "12px";
