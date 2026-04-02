# FlowPilot - Database Schema

## 1. ER Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              ENTITIES & RELATIONSHIPS                         │
└─────────────────────────────────────────────────────────────────────────────┘

┌──────────────────┐         ┌──────────────────┐         ┌──────────────────┐
│  organizations    │         │      users       │         │ subscriptions    │
├──────────────────┤         ├──────────────────┤         ├──────────────────┤
│ id (PK)          │◀────┐   │ id (PK)         │    ┌──▶│ id (PK)          │
│ name             │     │   │ email           │    │   │ org_id (FK)     │
│ created_at       │     │   │ org_id (FK)    │────┘   │ plan_id (FK)    │
└──────────────────┘     │   │ created_at      │        │ status          │
                        │   └──────────────────┘        │ current_period_ │
                        │                              │ end             │
                        │                              │ created_at      │
                        │                              └────────┬─────────┘
                        │                                       │
                        │                                       │
                        │                              ┌────────▼─────────┐
                        │                              │     plans        │
                        │                              ├──────────────────┤
                        │                              │ id (PK)          │
                        │                              │ name             │
                        │                              └──────────────────┘
                        │                                       │
                        │                                       │
                        │                              ┌────────▼─────────┐
                        │                              │  plan_features   │
                        │                              ├──────────────────┤
                        │                              │ id (PK)          │
                        │                              │ plan_id (FK)    │
                        └─────────────────────────────▶│ feature_id (FK) │
                        │                              │ enabled         │
                        │                              └──────────────────┘
                        │                                       │
                        │                                       │
                        │                              ┌────────▼─────────┐
                        │                              │   features       │
                        │                              ├──────────────────┤
                        │                              │ id (PK)          │
                        │                              │ key              │
                        │                              └──────────────────┘
                        │
                        │         ┌──────────────────┐
                        │         │    projects      │
                        │         ├──────────────────┤
                        │         │ id (PK)          │
                        └────────▶│ name             │
                        │         │ description      │
                        │         │ org_id (FK)      │
                        │         │ created_at       │
                        │         └──────────────────┘
                        │
                        │         ┌──────────────────┐
                        │         │ usage_tracking  │
                        │         ├──────────────────┤
                        └────────▶│ id (PK)          │
                                  │ org_id (FK)      │
                                  │ key              │
                                  │ used_value       │
                                  └──────────────────┘

┌──────────────────┐
│  usage_limits    │
├──────────────────┤
│ id (PK)          │
│ plan_id (FK)     │
│ key              │
│ limit_value      │
└──────────────────┘
```

## 2. Table Definitions

### 2.1 organizations (Tenant Root)

```sql
CREATE TABLE organizations (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  created_at    TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

**Purpose:** Root entity for multi-tenancy. All other entities belong to an organization.

**Indexes:**
- Primary key on `id`

---

### 2.2 users (Organization Members)

```sql
CREATE TABLE users (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email       TEXT NOT NULL UNIQUE,
  org_id      UUID REFERENCES organizations(id) ON DELETE CASCADE,
  created_at  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

**Purpose:** Links Supabase Auth users to organizations. Each user belongs to exactly one organization.

**Indexes:**
- Primary key on `id`
- Unique index on `email`
- Index on `org_id` (for RLS performance)

**Constraints:**
- `UNIQUE(email)`: One email per global user
- `FOREIGN KEY(org_id)`: References organization, cascades on delete

---

### 2.3 subscriptions (Plan Assignment)

```sql
CREATE TABLE subscriptions (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id              UUID REFERENCES organizations(id) ON DELETE CASCADE,
  plan_id             UUID REFERENCES plans(id),
  status              TEXT CHECK (status IN ('ACTIVE', 'EXPIRED')) DEFAULT 'ACTIVE',
  current_period_end  TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at          TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

**Purpose:** Links an organization to a subscription plan with lifecycle status.

**Indexes:**
- Primary key on `id`
- Index on `org_id` (for quick lookup)
- Index on `status` (for filtering active/expired)

**Constraints:**
- `CHECK(status IN ('ACTIVE', 'EXPIRED'))`: Restricts status values
- `FOREIGN KEY(org_id)`: Cascade delete with organization

---

### 2.4 plans (Plan Definitions)

```sql
CREATE TABLE plans (
  id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name  TEXT NOT NULL UNIQUE
);
```

**Purpose:** Defines available subscription plans. New plans can be added via SQL/UI without code changes.

**Seed Data:**
| ID | Name |
|----|------|
| `0000...001` | FREE |
| `0000...002` | PRO |

---

### 2.5 features (Feature Registry)

```sql
CREATE TABLE features (
  id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key     TEXT NOT NULL UNIQUE
);
```

**Purpose:** Central registry of all features. Features are toggled per-plan.

**Seed Data:**
| ID | Key |
|----|-----|
| `0000...010` | CREATE_PROJECT |
| `0000...011` | ADD_MEMBER |
| `0000...012` | VIEW_ANALYTICS |
| `0000...013` | PRIORITY_SUPPORT |

---

### 2.6 plan_features (Feature-Per-Plan Toggle)

```sql
CREATE TABLE plan_features (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id     UUID REFERENCES plans(id) ON DELETE CASCADE,
  feature_id  UUID REFERENCES features(id) ON DELETE CASCADE,
  enabled     BOOLEAN DEFAULT false,
  UNIQUE(plan_id, feature_id)
);
```

**Purpose:** Many-to-many relationship with enabled flag. Controls which features are available per plan.

**Indexes:**
- Primary key on `id`
- Unique constraint on `(plan_id, feature_id)`
- Foreign keys to plans and features with cascade delete

---

### 2.7 usage_limits (Plan Usage Caps)

```sql
CREATE TABLE usage_limits (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id      UUID REFERENCES plans(id) ON DELETE CASCADE,
  key          TEXT NOT NULL,
  limit_value  INTEGER NOT NULL,
  UNIQUE(plan_id, key)
);
```

**Purpose:** Defines maximum allowed usage per plan for usage-keyed limits.

**Seed Data:**
| Plan | Key | Limit |
|------|-----|-------|
| FREE | PROJECT_COUNT | 2 |
| PRO | PROJECT_COUNT | 10 |

---

### 2.8 usage_tracking (Per-Tenant Usage)

```sql
CREATE TABLE usage_tracking (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      UUID REFERENCES organizations(id) ON DELETE CASCADE,
  key         TEXT NOT NULL,
  used_value  INTEGER DEFAULT 0,
  UNIQUE(org_id, key)
);
```

**Purpose:** Tracks current usage per organization per usage-key. Updated atomically via UPSERT.

**Indexes:**
- Primary key on `id`
- Unique constraint on `(org_id, key)`

**Note:** This table is populated dynamically via the `increment_usage()` function.

---

### 2.9 projects (Tenant Resources)

```sql
CREATE TABLE projects (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL,
  description TEXT,
  org_id      UUID REFERENCES organizations(id) ON DELETE CASCADE,
  created_at  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

**Purpose:** Resource created by organizations. Limited by usage_tracking for FREE plan.

**Indexes:**
- Primary key on `id`
- Index on `org_id` (for filtering and RLS)

---

## 3. Relationships Summary

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         RELATIONSHIP SUMMARY                             │
└─────────────────────────────────────────────────────────────────────────┘

ORGANIZATION (1) ───────────── (M) USERS
  │                                    │ Each user belongs to one org
  │
  │ (1) ─────────────────────────── (1) SUBSCRIPTION
  │                                    │ Each org has one subscription
  │
  │                                         (M) ─────────── (1) PLAN
  │                                                      │ Plan defines features
  │
  │ PLAN (1) ────────────────────── (M) PLAN_FEATURES
  │                                                      │
  │                                         (M) ────────── (1) FEATURE
  │                                                       │
  │ PLAN (1) ────────────────────── (M) USAGE_LIMITS ────┘
  │
  │ ORG (1) ─────────────────────── (M) USAGE_TRACKING
  │                                           │ Tracks current usage
  │
  │ ORG (1) ─────────────────────── (M) PROJECTS
  │                                           │ Limited by usage limits
  │
  └────────────────────────────────────────────┘
```

## 4. Indexing Strategy

### Critical Indexes for Performance:

| Table | Index | Purpose |
|-------|-------|---------|
| users | `idx_users_org_id` | Fast org membership lookup for RLS |
| subscriptions | `idx_subscriptions_org_id` | Quick subscription lookup |
| subscriptions | `idx_subscriptions_status` | Filter active/expired |
| projects | `idx_projects_org_id` | Filter projects by org |
| usage_tracking | `idx_usage_tracking_org_id` | Usage lookups |

### Why These Indexes Matter:

1. **RLS Policy Performance**: `get_user_org_id()` uses `users.org_id` - indexed for O(1) lookup
2. **Entitlement Checks**: Multiple queries join on `org_id` - indexed for speed
3. **Usage Limit Checks**: `usage_tracking` queries filtered by `org_id` - must be indexed

---

## 5. Usage Tracking Flow

```
┌─────────────────────────────────────────────────────────────────────────┐
│                      USAGE TRACKING FLOW                                 │
└─────────────────────────────────────────────────────────────────────────┘

   ┌──────────────────────────────────────────────────────────────────┐
   │                     Database Triggers/Logic                        │
   │                                                                   │
   │   When user creates a resource:                                    │
   │                                                                   │
   │   1. INSERT into resource table (projects)                        │
   │         │                                                         │
   │         ▼                                                         │
   │   2. Call increment_usage(org_id, 'PROJECT_COUNT')              │
   │         │                                                         │
   │         ▼                                                         │
   │   ┌─────────────────────────────────────────────────────────┐   │
   │   │  PostgreSQL UPSERT (Atomic Operation)                   │   │
   │   │                                                           │   │
   │   │  INSERT INTO usage_tracking (org_id, key, used_value)    │   │
   │   │  VALUES ($1, 'PROJECT_COUNT', 1)                        │   │
   │   │  ON CONFLICT (org_id, key)                              │   │
   │   │  DO UPDATE SET used_value = used_value + 1               │   │
   │   │  RETURNING used_value;                                   │   │
   │   │                                                           │   │
   │   │  • Single query                                          │   │
   │   │  • PostgreSQL handles row locking                        │   │
   │   │  • No race conditions                                    │   │
   │   └─────────────────────────────────────────────────────────┘   │
   │                                                                   │
   └──────────────────────────────────────────────────────────────────┘
```

---

## 6. Subscription Lifecycle

```
┌─────────────────────────────────────────────────────────────────────────┐
│                     SUBSCRIPTION STATES                                  │
└─────────────────────────────────────────────────────────────────────────┘

   ┌─────────────┐
   │   ACTIVE    │──────────────────────────────┐
   └─────────────┘                              │
          │                                     │
          │ (manual change or                   │ (period end
          │  billing webhook)                   │  reached)
          │                                     │
          ▼                                     ▼
   ┌─────────────┐                    ┌─────────────┐
   │   EXPIRED   │                    │  GRACE      │ (future)
   └─────────────┘                    │  PERIOD     │
                                     └─────────────┘

   ┌─────────────────────────────────────────────────────────────────┐
   │                         State Transitions                         │
   │                                                                  │
   │   ACTIVE ──▶ EXPIRED                                              │
   │   • Plan period ends                                              │
   │   • Payment fails                                                 │
   │   • Manual cancellation                                          │
   │                                                                  │
   │   Result: Premium features blocked, usage limits enforced         │
   │                                                                  │
   │   EXPIRED ──▶ ACTIVE                                              │
   │   • User upgrades/resubscribes                                    │
   │   • Admin manually activates                                      │
   │                                                                  │
   │   Result: Premium features restored                              │
   └─────────────────────────────────────────────────────────────────┘
```

---

## 7. Extending the System

### Adding a New Feature:

```sql
-- 1. Add feature to registry
INSERT INTO features (id, key) VALUES 
  ('uuid-here', 'NEW_FEATURE');

-- 2. Enable for specific plans
INSERT INTO plan_features (plan_id, feature_id, enabled) 
SELECT 
  p.id, 
  f.id, 
  true  -- enabled
FROM plans p, features f 
WHERE p.name = 'PRO' AND f.key = 'NEW_FEATURE';

-- 3. Add usage limit if needed
INSERT INTO usage_limits (plan_id, key, limit_value)
SELECT id, 'NEW_FEATURE_LIMIT', 100
FROM plans WHERE name = 'PRO';
```

**No code changes required!**

### Adding a New Plan:

```sql
INSERT INTO plans (name) VALUES ('ENTERPRISE');

-- Copy features from PRO
INSERT INTO plan_features (plan_id, feature_id, enabled)
SELECT 
  (SELECT id FROM plans WHERE name = 'ENTERPRISE'),
  feature_id,
  enabled
FROM plan_features pf
JOIN plans p ON pf.plan_id = p.id
WHERE p.name = 'PRO';

-- Add higher limits
INSERT INTO usage_limits (plan_id, key, limit_value)
SELECT id, 'PROJECT_COUNT', 100
FROM plans WHERE name = 'ENTERPRISE';
```
