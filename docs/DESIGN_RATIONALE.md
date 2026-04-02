# FlowPilot - Design Rationale

## 1. Why This Schema Design?

### 1.1 Normalized Feature-First Approach

We chose a **normalized** schema where features are stored in a dedicated `features` table rather than being hardcoded. This enables:

- **Dynamic feature management**: Add features via SQL without deployment
- **Plan agnostic**: Features are defined once, enabled per-plan in `plan_features`
- **Auditability**: Track which features exist and their status
- **Future-proofing**: Easy to add feature flags, metadata, or pricing tiers

**Alternative considered:** JSON column with feature flags
- **Rejected because:** Harder to query, no foreign keys, less type-safe

### 1.2 Why `plan_features` Junction Table?

Instead of embedding features in the `plans` table, we use a junction table because:

1. **Sparse matrices**: Most features are disabled for most plans
2. **Clear semantics**: `enabled` flag makes intent obvious
3. **Easy reporting**: Count enabled features per plan with simple query
4. **Scalability**: Adding a new feature is one row, not schema migration

### 1.3 Why Separate `usage_limits` and `usage_tracking`?

We separate **limits** (what's allowed) from **tracking** (what's used) because:

| Table | Purpose | Changes When? |
|-------|---------|--------------|
| `usage_limits` | Defines max allowed | Rarely (plan configuration) |
| `usage_tracking` | Records current usage | On every resource creation |

**Benefits:**
- Clear separation of configuration vs. state
- Can reset usage without affecting limits
- Historical tracking possible (if needed later)

---

## 2. How the System Scales to Large Tenants

### 2.1 Horizontal Scaling via Connection Pooling

```
┌─────────────────────────────────────────────────────────────────────────┐
│                     CONNECTION POOLING                                   │
└─────────────────────────────────────────────────────────────────────────┘

   Client Requests
        │
        ▼
   ┌────────────────┐
   │ Supabase Pooler │  ← Reuses connections (transaction mode)
   └────────┬───────┘
            │
            ▼
   ┌────────────────┐
   │ PostgreSQL     │  ← Single write, multiple read replicas possible
   │ Primary        │
   └────────────────┘

   Pooler Config: pool_mode = "transaction"
   • Connections released after transaction
   • Scales to thousands of concurrent users
```

### 2.2 RLS Performance Optimization

RLS policies execute for every query. Our `get_user_org_id()` function is optimized:

```sql
CREATE OR REPLACE FUNCTION get_user_org_id(p_user_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER        -- Runs as schema owner, bypasses RLS
SET search_path = public
AS $$
DECLARE
  v_org_id UUID;
BEGIN
  SELECT org_id INTO v_org_id 
  FROM users 
  WHERE id = p_user_id;
  RETURN v_org_id;
END;
$$;
```

**Why this is fast:**
- **SECURITY DEFINER**: Bypasses RLS recursion check
- **SET search_path**: Security hardening
- **Single row lookup**: Indexed by primary key
- **No joins**: Simple WHERE clause

### 2.3 Index Strategy for Scale

| Query Pattern | Index | Why |
|--------------|-------|-----|
| "Get user's org" | `users(id)` PK | Primary key = instant |
| "Get org's projects" | `idx_projects_org_id` | B-tree on org_id |
| "Get active subscription" | Composite on `(org_id, status)` | Covers both WHERE clauses |
| "Get usage for org" | `UNIQUE(org_id, key)` | Covers UPSERT and SELECT |

---

## 3. Race Condition Prevention in Usage Updates

### 3.1 The Problem

If two users create projects simultaneously:

```
Traditional approach (BROKEN):
─────────────────────────────────
Request A: SELECT used_value → 1
Request B: SELECT used_value → 1
Request A: UPDATE used_value = 2
Request B: UPDATE used_value = 2
Result: Used = 2 (should be 3!)
```

### 3.2 Our Solution: Atomic UPSERT

```sql
CREATE OR REPLACE FUNCTION increment_usage(p_org_id UUID, p_key TEXT)
RETURNS INTEGER AS $$
DECLARE
  new_value INTEGER;
BEGIN
  INSERT INTO usage_tracking (org_id, key, used_value)
  VALUES (p_org_id, p_key, 1)
  ON CONFLICT (org_id, key) 
  DO UPDATE SET 
    used_value = usage_tracking.used_value + 1
  RETURNING used_value INTO new_value;
  
  RETURN new_value;
END;
$$ LANGUAGE plpgsql;
```

**Why this works:**
- **Single SQL statement**: PostgreSQL acquires row lock atomically
- **ON CONFLICT**: Handles both INSERT (new org) and UPDATE (existing)
- **RETURNING**: Gets new value for confirmation
- **PostgreSQL MVCC**: Locking is non-blocking for reads

### 3.3 Verification

```sql
-- Test with concurrent connections
SELECT increment_usage('org-uuid', 'PROJECT_COUNT');

-- Returns new value immediately
-- Even with 1000 concurrent calls, final value = 1000
```

---

## 4. Plan Upgrade/Downgrade Strategy

### 4.1 Upgrade Flow (FREE → PRO)

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         UPGRADE FLOW                                     │
└─────────────────────────────────────────────────────────────────────────┘

   1. User clicks "Upgrade to Pro" on Settings page
         │
         ▼
   2. Frontend calls /api/subscription/upgrade
         │
         ▼
   3. API updates subscription:
      UPDATE subscriptions 
      SET plan_id = 'pro-plan-uuid', 
          status = 'ACTIVE',
          current_period_end = NOW() + 30 days
      WHERE org_id = ? AND status = 'ACTIVE';
         │
         ▼
   4. Usage limits now read from PRO limits
         │
         ▼
   5. User can now create up to 10 projects (vs. 2)
      Features like ADD_MEMBER now enabled

   IMMEDIATE EFFECT - No data migration needed!
```

### 4.2 Downgrade Flow (PRO → FREE)

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        DOWNGRADE FLOW                                    │
└─────────────────────────────────────────────────────────────────────────┘

   Scenario: User exceeds FREE limits after downgrade
   
   1. Admin/API sets subscription.plan_id = 'free-plan-uuid'
         │
         ▼
   2. On next resource creation attempt:
      • checkEntitlement() reads FREE plan limits
      • If current usage >= new limit → BLOCKED
      • Error: "Usage limit exceeded. Please delete resources."
         │
         ▼
   3. User must delete resources to fit within FREE tier
      OR re-upgrade to PRO

   GRACEFUL HANDLING: Existing resources NOT deleted
   This is a business decision - can be changed to auto-delete
```

### 4.3 Handling Exceeded Limits on Downgrade

**Current behavior:** Users with >2 projects on FREE cannot create more, but keep existing.

**Alternative strategies:**

| Strategy | Pros | Cons |
|----------|------|------|
| **Grace period** | User-friendly | Complex code |
| **Auto-delete oldest** | Automatic | Data loss |
| **Read-only mode** | Safe | Limited functionality |
| **Manual action required** | Clear | Friction |

---

## 5. Extending the System for New Features

### 5.1 Adding a New Feature

```sql
-- Step 1: Register feature
INSERT INTO features (id, key) 
VALUES ('00000000-0000-0000-0000-000000000020', 'EXPORT_DATA');

-- Step 2: Enable for PRO plan
INSERT INTO plan_features (plan_id, feature_id, enabled)
SELECT 
  id, 
  '00000000-0000-0000-0000-000000000020',
  true
FROM plans WHERE name = 'PRO';

-- Step 3: Code the check (if complex logic needed)
-- In entitlement.ts:
const FEATURES = {
  // ... existing
  EXPORT_DATA: 'EXPORT_DATA',
};
```

**Zero deployment required for database changes!**

### 5.2 Adding a New Usage Limit

```sql
-- Step 1: Add limit to PRO plan
INSERT INTO usage_limits (plan_id, key, limit_value)
VALUES (
  (SELECT id FROM plans WHERE name = 'PRO'),
  'STORAGE_GB',
  100
);

-- Step 2: Track usage in application
-- In usage_tracking: key = 'STORAGE_GB', used_value = actual_gb

-- Step 3: Check in entitlement
await checkEntitlement({
  orgId,
  usageKey: 'STORAGE_GB',
});
```

### 5.3 Adding a New Plan

```sql
-- Step 1: Create plan
INSERT INTO plans (name) VALUES ('ENTERPRISE');

-- Step 2: Copy features from PRO
INSERT INTO plan_features (plan_id, feature_id, enabled)
SELECT 
  (SELECT id FROM plans WHERE name = 'ENTERPRISE'),
  feature_id,
  enabled
FROM plan_features pf
JOIN plans p ON pf.plan_id = p.id
WHERE p.name = 'PRO';

-- Step 3: Set higher limits
INSERT INTO usage_limits (plan_id, key, limit_value)
VALUES 
  ((SELECT id FROM plans WHERE name = 'ENTERPRISE'), 'PROJECT_COUNT', 100),
  ((SELECT id FROM plans WHERE name = 'ENTERPRISE'), 'STORAGE_GB', 1000);
```

---

## 6. Security Considerations

### 6.1 RLS Policy Security

```sql
-- Our policy pattern (secure):
CREATE POLICY "Users can view their org"
  ON organizations FOR SELECT TO authenticated
  USING (id = get_user_org_id(auth.uid()));

-- Why SECURITY DEFINER function?
-- Direct subquery causes infinite recursion:
--   policy → users → policy → users → ...
--
-- Solution: Function runs as schema owner, bypasses RLS
```

### 6.2 SQL Injection Prevention

All user inputs are passed via parameterized queries:

```typescript
// ✅ SAFE - parameterized
const { data } = await supabase
  .from('projects')
  .select('*')
  .eq('org_id', orgId);  // Parameterized

// ❌ DANGEROUS - never do this
// `${supabaseUrl}/rest/v1/projects?org_id=eq.${orgId}`
```

### 6.3 Service Role Key Protection

- Stored in environment variables only
- Never exposed to frontend
- Used only in server-side API routes
- Service role bypasses RLS (intentional)

---

## 7. Performance Benchmarks

| Operation | Expected Latency | Notes |
|-----------|-----------------|-------|
| User signup | < 500ms | Auth + DB insert |
| Check entitlement | < 50ms | Single query with join |
| Create project | < 200ms | Insert + increment usage |
| Get subscription | < 30ms | Cached in component state |

**Scaling expectations:**
- 1,000 tenants: No changes needed
- 10,000 tenants: Add connection pooler
- 100,000+ tenants: Read replicas, consider caching

---

## 8. Future Improvements

### 8.1 Short-term

- [ ] Add subscription history table for billing audit
- [ ] Implement grace period for expired subscriptions
- [ ] Add webhook support for external billing (Stripe)

### 8.2 Long-term

- [ ] Multi-subscription support (e.g., base + add-ons)
- [ ] Feature flags with rollout percentages
- [ ] Usage analytics dashboard
- [ ] A/B testing for feature availability
