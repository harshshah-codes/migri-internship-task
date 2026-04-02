-- FlowPilot Database Migration
-- Run this entire file in Supabase SQL Editor or via CLI
-- This creates all tables, RLS policies, and seed data

-- ================================
-- PART 1: SCHEMA
-- ================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Organizations
CREATE TABLE IF NOT EXISTS organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Users
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Plans
CREATE TABLE IF NOT EXISTS plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE
);

-- Features
CREATE TABLE IF NOT EXISTS features (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE
);

-- Plan features
CREATE TABLE IF NOT EXISTS plan_features (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID REFERENCES plans(id) ON DELETE CASCADE,
  feature_id UUID REFERENCES features(id) ON DELETE CASCADE,
  enabled BOOLEAN DEFAULT false,
  UNIQUE(plan_id, feature_id)
);

-- Subscriptions
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  plan_id UUID REFERENCES plans(id),
  status TEXT CHECK (status IN ('ACTIVE', 'EXPIRED')) DEFAULT 'ACTIVE',
  current_period_end TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Usage limits
CREATE TABLE IF NOT EXISTS usage_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID REFERENCES plans(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  limit_value INTEGER NOT NULL,
  UNIQUE(plan_id, key)
);

-- Usage tracking
CREATE TABLE IF NOT EXISTS usage_tracking (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  used_value INTEGER DEFAULT 0,
  UNIQUE(org_id, key)
);

-- Projects
CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_users_org_id ON users(org_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_org_id ON subscriptions(org_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_projects_org_id ON projects(org_id);
CREATE INDEX IF NOT EXISTS idx_usage_tracking_org_id ON usage_tracking(org_id);

-- Function for atomic increment
CREATE OR REPLACE FUNCTION increment_usage(p_org_id UUID, p_key TEXT)
RETURNS INTEGER AS $$
DECLARE
  new_value INTEGER;
BEGIN
  INSERT INTO usage_tracking (org_id, key, used_value)
  VALUES (p_org_id, p_key, 1)
  ON CONFLICT (org_id, key) DO UPDATE SET used_value = usage_tracking.used_value + 1
  RETURNING used_value INTO new_value;
  RETURN new_value;
END;
$$ LANGUAGE plpgsql;

-- ================================
-- PART 2: RLS & GRANTS
-- ================================

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE features ENABLE ROW LEVEL SECURITY;
ALTER TABLE plan_features ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage_tracking ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated;

-- ================================
-- PART 3: POLICIES
-- ================================

-- Organizations
DROP POLICY IF EXISTS "Users can view their org" ON organizations;
CREATE POLICY "Users can view their org"
  ON organizations FOR SELECT TO authenticated
  USING (id IN (SELECT org_id FROM users WHERE id = auth.uid()));

DROP POLICY IF EXISTS "Users can create orgs" ON organizations;
CREATE POLICY "Users can create orgs"
  ON organizations FOR INSERT TO authenticated
  WITH CHECK (true);

-- Users
DROP POLICY IF EXISTS "Users can view users in their org" ON users;
CREATE POLICY "Users can view users in their org"
  ON users FOR SELECT TO authenticated
  USING (org_id IN (SELECT org_id FROM users WHERE id = auth.uid()));

DROP POLICY IF EXISTS "Users can create users in their org" ON users;
CREATE POLICY "Users can create users in their org"
  ON users FOR INSERT TO authenticated
  WITH CHECK (org_id IN (SELECT org_id FROM users WHERE id = auth.uid()));

DROP POLICY IF EXISTS "Users can update their own profile" ON users;
CREATE POLICY "Users can update their own profile"
  ON users FOR UPDATE TO authenticated
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- Plans (read-only)
DROP POLICY IF EXISTS "Users can view plans" ON plans;
CREATE POLICY "Users can view plans"
  ON plans FOR SELECT TO authenticated USING (true);

-- Features (read-only)
DROP POLICY IF EXISTS "Users can view features" ON features;
CREATE POLICY "Users can view features"
  ON features FOR SELECT TO authenticated USING (true);

-- Plan features (read-only)
DROP POLICY IF EXISTS "Users can view plan features" ON plan_features;
CREATE POLICY "Users can view plan features"
  ON plan_features FOR SELECT TO authenticated USING (true);

-- Usage limits (read-only)
DROP POLICY IF EXISTS "Users can view usage limits" ON usage_limits;
CREATE POLICY "Users can view usage limits"
  ON usage_limits FOR SELECT TO authenticated USING (true);

-- Subscriptions
DROP POLICY IF EXISTS "Users can view their subscriptions" ON subscriptions;
CREATE POLICY "Users can view their subscriptions"
  ON subscriptions FOR SELECT TO authenticated
  USING (org_id IN (SELECT org_id FROM users WHERE id = auth.uid()));

DROP POLICY IF EXISTS "Users can create subscriptions" ON subscriptions;
CREATE POLICY "Users can create subscriptions"
  ON subscriptions FOR INSERT TO authenticated
  WITH CHECK (org_id IN (SELECT org_id FROM users WHERE id = auth.uid()));

-- Usage tracking
DROP POLICY IF EXISTS "Users can view usage tracking" ON usage_tracking;
CREATE POLICY "Users can view usage tracking"
  ON usage_tracking FOR SELECT TO authenticated
  USING (org_id IN (SELECT org_id FROM users WHERE id = auth.uid()));

DROP POLICY IF EXISTS "Users can update usage tracking" ON usage_tracking;
CREATE POLICY "Users can update usage tracking"
  ON usage_tracking FOR UPDATE TO authenticated
  USING (org_id IN (SELECT org_id FROM users WHERE id = auth.uid()))
  WITH CHECK (org_id IN (SELECT org_id FROM users WHERE id = auth.uid()));

-- Projects
DROP POLICY IF EXISTS "Users can view their projects" ON projects;
CREATE POLICY "Users can view their projects"
  ON projects FOR SELECT TO authenticated
  USING (org_id IN (SELECT org_id FROM users WHERE id = auth.uid()));

DROP POLICY IF EXISTS "Users can create projects" ON projects;
CREATE POLICY "Users can create projects"
  ON projects FOR INSERT TO authenticated
  WITH CHECK (org_id IN (SELECT org_id FROM users WHERE id = auth.uid()));

DROP POLICY IF EXISTS "Users can update their projects" ON projects;
CREATE POLICY "Users can update their projects"
  ON projects FOR UPDATE TO authenticated
  USING (org_id IN (SELECT org_id FROM users WHERE id = auth.uid()))
  WITH CHECK (org_id IN (SELECT org_id FROM users WHERE id = auth.uid()));

DROP POLICY IF EXISTS "Users can delete their projects" ON projects;
CREATE POLICY "Users can delete their projects"
  ON projects FOR DELETE TO authenticated
  USING (org_id IN (SELECT org_id FROM users WHERE id = auth.uid()));

-- ================================
-- PART 4: SEED DATA
-- ================================

INSERT INTO plans (id, name) VALUES
  ('00000000-0000-0000-0000-000000000001', 'FREE'),
  ('00000000-0000-0000-0000-000000000002', 'PRO')
ON CONFLICT (name) DO NOTHING;

INSERT INTO features (id, key) VALUES
  ('00000000-0000-0000-0000-000000000010', 'CREATE_PROJECT'),
  ('00000000-0000-0000-0000-000000000011', 'ADD_MEMBER'),
  ('00000000-0000-0000-0000-000000000012', 'VIEW_ANALYTICS'),
  ('00000000-0000-0000-0000-000000000013', 'PRIORITY_SUPPORT')
ON CONFLICT (key) DO NOTHING;

INSERT INTO plan_features (id, plan_id, feature_id, enabled) VALUES
  ('00000000-0000-0000-0000-000000000100', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000010', true),
  ('00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000011', false),
  ('00000000-0000-0000-0000-000000000102', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000012', false),
  ('00000000-0000-0000-0000-000000000103', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000013', false),
  ('00000000-0000-0000-0000-000000000200', '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000010', true),
  ('00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000011', true),
  ('00000000-0000-0000-0000-000000000202', '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000012', true),
  ('00000000-0000-0000-0000-000000000203', '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000013', true)
ON CONFLICT (plan_id, feature_id) DO NOTHING;

INSERT INTO usage_limits (id, plan_id, key, limit_value) VALUES
  ('00000000-0000-0000-0000-000000000300', '00000000-0000-0000-0000-000000000001', 'PROJECT_COUNT', 2),
  ('00000000-0000-0000-0000-000000000400', '00000000-0000-0000-0000-000000000002', 'PROJECT_COUNT', 10)
ON CONFLICT (plan_id, key) DO NOTHING;
