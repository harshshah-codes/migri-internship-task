# FlowPilot - System Architecture

## 1. System Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT LAYER                                     │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                         Next.js App                                   │   │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────────┐   │   │
│  │  │   Browser    │  │  Dashboard   │  │     Settings Pages      │   │   │
│  │  │  (React)    │──│  (Projects)  │  │  (Subscription/Users)  │   │   │
│  │  └──────────────┘  └──────────────┘  └──────────────────────────┘   │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              API LAYER (Next.js API Routes)                  │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  │   │
│  │  │   /api/    │  │   /api/    │  │   /api/    │  │   /api/     │  │   │
│  │  │  projects  │  │ subscription│  │organization│  │  members    │  │   │
│  │  │   (POST)   │  │  (GET)     │  │  (GET)     │  │  (POST)     │  │   │
│  │  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  │   │
│  │         │                 │                 │                 │         │   │
│  │         └────────────┬────┴────────┬────────┴─────────────────┘         │   │
│  │                      │            │                                   │   │
│  │                      ▼            ▼                                   │   │
│  │              ┌──────────────┐  ┌──────────────┐                      │   │
│  │              │ checkEntitle-│  │  supabase   │                      │   │
│  │              │    ment()    │  │   Admin     │                      │   │
│  │              │  (Feature &  │  │   Client    │                      │   │
│  │              │   Usage)     │  │  (Bypass   │                      │   │
│  │              └──────────────┘  │   RLS)     │                      │   │
│  │                               └──────────────┘                      │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         SUPABASE (PostgreSQL + Auth)                         │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                         PUBLIC SCHEMA                                  │   │
│  │                                                                       │   │
│  │   ┌─────────────┐     ┌─────────────┐     ┌─────────────────────┐   │   │
│  │   │organizations│────▶│   users     │◀────│   subscriptions     │   │   │
│  │   │  (tenant)  │     │  (member)   │     │    (plan link)     │   │   │
│  │   └─────────────┘     └─────────────┘     └──────────┬──────────┘   │   │
│  │          │                                          │               │   │
│  │          │                                          ▼               │   │
│  │          │                                 ┌─────────────┐        │   │
│  │          │                                 │   plans     │        │   │
│  │          │                                 └──────┬──────┘        │   │
│  │          │                                        │                 │   │
│  │          │              ┌────────────────────────┬┴────────┐         │   │
│  │          │              ▼                       ▼                    │   │
│  │          │     ┌─────────────┐          ┌─────────────┐            │   │
│  │          └────▶│  projects   │          │plan_features│            │   │
│  │                   └─────────────┘          └──────┬──────┘            │   │
│  │                                                    │                   │   │
│  │                                                    ▼                   │   │
│  │                                            ┌─────────────┐            │   │
│  │                                            │  features   │            │   │
│  │                                            └─────────────┘            │   │
│  │                                                                       │   │
│  │   ┌─────────────┐     ┌─────────────┐                                │   │
│  │   │usage_tracking│    │usage_limits │                                │   │
│  │   │  (current)  │◀────│  (plan cap) │                                │   │
│  │   └─────────────┘     └─────────────┘                                │   │
│  │                                                                       │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                    RLS (Row Level Security)                          │   │
│  │   • Every table has RLS enabled                                     │   │
│  │   • Policies check org_id via get_user_org_id() function            │   │
│  │   • SECURITY DEFINER prevents infinite recursion                     │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
```

## 2. Entitlement Decision Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                   API Request Received                            │
│                   POST /api/projects                              │
└─────────────────────────┬───────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────────┐
│              Check Authentication (JWT Token)                    │
│              • Extract user ID from auth.uid()                   │
│              • Verify token validity                              │
└─────────────────────────┬───────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────────┐
│           Get Organization ID (get_user_org_id)                  │
│           • SECURITY DEFINER function bypasses RLS              │
│           • Returns org_id for authenticated user                │
└─────────────────────────┬───────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────────┐
│              Check Subscription Status                           │
│              • Query subscriptions table                         │
│              • Filter: org_id AND status = 'ACTIVE'             │
└─────────────────────────┬───────────────────────────────────────┘
                          │
                    ┌─────┴─────┐
                    │  EXISTS?  │
                    └─────┬─────┘
                          │
              ┌───────────┴───────────┐
              │                       │
              ▼                       ▼
         [NO SUBSCRIPTION]      [HAS SUBSCRIPTION]
              │                       │
              ▼                       ▼
     Return 403:              ┌─────────────────────────────────┐
     "No active               │   Check Feature Entitlement     │
      subscription"          │   • Query plan_features         │
                              │   • Check feature.enabled       │
                              └─────────────────┬───────────────┘
                                                │
                                        ┌──────┴──────┐
                                        │  ENABLED?   │
                                        └──────┬──────┘
                                               │
                                   ┌───────────┴───────────┐
                                   │                       │
                                   ▼                       ▼
                              [DISABLED]              [ENABLED]
                                   │                       │
                                   ▼                       ▼
                          Return 403:              ┌─────────────────────┐
                          "Feature not            │ Check Usage Limit   │
                           available on          │ • Query usage_tracking
                           your plan"            │ • Query usage_limits
                                              └──────────┬────────────┘
                                                         │
                                                 ┌───────┴───────┐
                                                 │  UNDER LIMIT? │
                                                 └───────┬───────┘
                                                         │
                                             ┌───────────┴───────────┐
                                             │                       │
                                             ▼                       ▼
                                        [EXCEEDED]             [WITHIN]
                                             │                       │
                                             ▼                       ▼
                                    Return 403:           ┌───────────────────┐
                                    "Usage limit        │   ALLOW ACTION    │
                                     exceeded"          │   Create Project  │
                                                      │   Increment Usage │
                                                      └───────────────────┘
```

## 3. Tenant Isolation Strategy

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           TENANT ISOLATION LAYER                            │
└─────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────┐
│                           Organization A (Tenant)                         │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │  users: [user_a1, user_a2]                                      │    │
│  │  subscription: FREE (2 projects)                                │    │
│  │  projects: [proj_a1, proj_a2]                                   │    │
│  │  usage_tracking: PROJECT_COUNT = 2                               │    │
│  │                                                                      │    │
│  │  RLS Policy: org_id = 'org-a-id'                                 │    │
│  └─────────────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────┐
│                           Organization B (Tenant)                         │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │  users: [user_b1]                                               │    │
│  │  subscription: PRO (10 projects)                                 │    │
│  │  projects: [proj_b1]                                             │    │
│  │  usage_tracking: PROJECT_COUNT = 1                               │    │
│  │                                                                      │    │
│  │  RLS Policy: org_id = 'org-b-id'                                 │    │
│  └─────────────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────┐
│                         Isolation Mechanisms                             │
│                                                                          │
│  1. RLS (Row Level Security)                                           │
│     └── All queries filtered by org_id                                   │
│                                                                          │
│  2. SECURITY DEFINER Helper Function                                    │
│     └── get_user_org_id() bypasses RLS to prevent recursion             │
│                                                                          │
│  3. API-Level Validation                                                │
│     └── orgId passed in request body/params                             │
│     └── Verified against authenticated user                              │
│                                                                          │
│  4. Database Grants                                                     │
│     └── Service role can access all data                                │
│     └── Anon/authenticated users limited by RLS                         │
└─────────────────────────────────────────────────────────────────────────┘
```

## 4. Subscription Enforcement Mechanism

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    SUBSCRIPTION ENFORCEMENT FLOW                        │
└─────────────────────────────────────────────────────────────────────────┘

    ┌──────────────────────────────────────────────────────────────────┐
    │                     Plan Configuration (Database)                  │
    │                                                                   │
    │   ┌─────────┐    ┌────────────────┐    ┌────────────────────┐    │
    │   │ FREE    │    │ CREATE_PROJECT │───▶│    enabled: true   │    │
    │   │         │    │ ADD_MEMBER     │───▶│    enabled: false  │    │
    │   │ limit:2 │    │ VIEW_ANALYTICS│───▶│    enabled: false  │    │
    │   └─────────┘    └────────────────┘    └────────────────────┘    │
    │                                                                   │
    │   ┌─────────┐    ┌────────────────┐    ┌────────────────────┐    │
    │   │ PRO     │    │ CREATE_PROJECT │───▶│    enabled: true   │    │
    │   │         │    │ ADD_MEMBER     │───▶│    enabled: true   │    │
    │   │ limit:10│    │ VIEW_ANALYTICS│───▶│    enabled: true   │    │
    │   └─────────┘    └────────────────┘    └────────────────────┘    │
    └──────────────────────────────────────────────────────────────────┘

    ┌──────────────────────────────────────────────────────────────────┐
    │                     Enforcement Points                            │
    │                                                                   │
    │   Request ──▶ Auth Check ──▶ Subscription Check ──▶ Feature      │
    │                                       │               Check       │
    │                                       │                 │         │
    │                                       ▼                 ▼         │
    │                              ┌────────────────┐  ┌──────────────┐ │
    │                              │ Subscription   │  │ Plan Feature │ │
    │                              │ Status =      │  │ Enabled =    │ │
    │                              │ ACTIVE?       │  │ TRUE?        │ │
    │                              └───────┬────────┘ └──────┬───────┘ │
    │                                      │                  │         │
    │                                      └────────┬─────────┘         │
    │                                               │                   │
    │                                               ▼                   │
    │                                      ┌──────────────┐            │
    │                                      │ Usage Limit  │            │
    │                                      │ Check        │            │
    │                                      └──────┬───────┘            │
    │                                             │                    │
    │                                             ▼                    │
    │                                    ┌──────────────┐             │
    │                                    │ Usage < Limit│             │
    │                                    │ ?            │             │
    │                                    └──────────────┘             │
    └──────────────────────────────────────────────────────────────────┘
```

## 5. Middleware Design

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         Entitlement Middleware                           │
└─────────────────────────────────────────────────────────────────────────┘

   Request with Feature Request
   ────────────────────────────
   {
     "action": "CREATE_PROJECT",
     "orgId": "org-uuid",
     "userId": "user-uuid"
   }
           │
           ▼
   ┌───────────────────┐
   │ 1. Authenticate   │──── Error 401 ───▶ Reject
   │    User           │
   └────────┬──────────┘
            │ OK
            ▼
   ┌───────────────────┐
   │ 2. Get Org ID     │──── Error 403 ───▶ Reject
   │    (from user)    │     "Invalid tenant"
   └────────┬──────────┘
            │ OK
            ▼
   ┌───────────────────┐
   │ 3. Check Sub      │──── Error 403 ───▶ Reject
   │    Status         │     "No active subscription"
   └────────┬──────────┘
            │ ACTIVE
            ▼
   ┌───────────────────┐
   │ 4. Check Feature  │──── Error 403 ───▶ Reject
   │    Entitlement    │     "Feature not available"
   └────────┬──────────┘
            │ Enabled
            ▼
   ┌───────────────────┐
   │ 5. Check Usage    │──── Error 403 ───▶ Reject
   │    Limit          │     "Usage limit exceeded"
   └────────┬──────────┘
            │ Within Limit
            ▼
   ┌───────────────────┐
   │ 6. Execute       │──── Error 500 ───▶ Reject
   │    Action        │     "Internal error"
   └────────┬──────────┘
            │ Success
            ▼
   ┌───────────────────┐
   │ 7. Increment      │──── Non-blocking
   │    Usage          │     (Async)
   └───────────────────┘
            │
            ▼
        Success Response
```

## 6. Usage Update Race Condition Handling

```
┌─────────────────────────────────────────────────────────────────────────┐
│                   ATOMIC USAGE INCREMENT (UPSERT)                       │
└─────────────────────────────────────────────────────────────────────────┘

   Traditional Approach (Vulnerable):
   ────────────────────────────────
   1. SELECT current_value    ──▶ 2
   2. UPDATE value = value+1  ──▶ 3
   
   Problem: Two concurrent requests both read 2, both write 3
   Result: Lost update (should be 4)

   Our Approach (Atomic UPSERT):
   ─────────────────────────────
   
   ┌───────────────────────────────────────────────────────────────────┐
   │                     PostgreSQL UPSERT                               │
   │                                                                   │
   │  INSERT INTO usage_tracking (org_id, key, used_value)            │
   │  VALUES ($1, $2, 1)                                              │
   │  ON CONFLICT (org_id, key)                                        │
   │  DO UPDATE SET used_value = usage_tracking.used_value + 1          │
   │  RETURNING used_value;                                             │
   │                                                                   │
   │  • Single atomic operation                                         │
   │  • PostgreSQL handles locking internally                          │
   │  • No race condition possible                                     │
   └───────────────────────────────────────────────────────────────────┘
```

## 7. Component Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           FRONTEND COMPONENTS                           │
└─────────────────────────────────────────────────────────────────────────┘

   ┌─────────────────────────────────────────────────────────────────┐
   │                     Auth Flow                                     │
   │                                                                   │
   │   ┌─────────┐     ┌─────────┐     ┌─────────────────────────┐   │
   │   │  Login  │────▶│ SignUp  │────▶│ AuthProvider Context   │   │
   │   │  Page   │     │  Page   │     │ • user.id               │   │
   │   └─────────┘     └─────────┘     │ • user.orgId            │   │
   │                                     │ • user.email            │   │
   │                                     └─────────────────────────┘   │
   │                                            │                      │
   │                                            ▼                      │
   │                                     ┌─────────────────┐           │
   │                                     │ ProtectedRoute  │           │
   │                                     │ (redirect if    │           │
   │                                     │  not logged in) │           │
   │                                     └─────────────────┘           │
   └─────────────────────────────────────────────────────────────────┘

   ┌─────────────────────────────────────────────────────────────────┐
   │                     Dashboard Components                          │
   │                                                                   │
   │   ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐   │
   │   │  Dashboard   │  │   Projects   │  │      Settings        │   │
   │   │   (Home)     │  │    List     │  │  • Organization      │   │
   │   │              │  │              │  │  • Subscription      │   │
   │   │ • Stats      │  │ • Create     │  │  • Members (Invite)   │   │
   │   │ • Recent     │  │ • Delete     │  │  • Upgrade           │   │
   │   └──────────────┘  └──────────────┘  └──────────────────────┘   │
   │                                                                   │
   │   ┌──────────────┐  ┌──────────────┐                            │
   │   │   Create     │  │   Payment    │                            │
   │   │   Project    │  │   (Mock)     │                            │
   │   │   Form       │  │              │                            │
   │   └──────────────┘  └──────────────┘                            │
   └─────────────────────────────────────────────────────────────────┘
```
