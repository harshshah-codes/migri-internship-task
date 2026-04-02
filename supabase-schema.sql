-- FlowPilot Database Schema

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ================================
-- CLEAN RESET
-- ================================
DROP TABLE IF EXISTS projects CASCADE;
DROP TABLE IF EXISTS usage_tracking CASCADE;
DROP TABLE IF EXISTS subscriptions CASCADE;
DROP TABLE IF EXISTS usage_limits CASCADE;
DROP TABLE IF EXISTS plan_features CASCADE;
DROP TABLE IF EXISTS features CASCADE;
DROP TABLE IF EXISTS plans CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS organizations CASCADE;
DROP FUNCTION IF EXISTS increment_usage(UUID, TEXT) CASCADE;

-- ================================
-- TABLES
-- ================================

CREATE TABLE organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE features (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE
);

CREATE TABLE plan_features (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID REFERENCES plans(id) ON DELETE CASCADE,
  feature_id UUID REFERENCES features(id) ON DELETE CASCADE,
  enabled BOOLEAN DEFAULT false,
  UNIQUE(plan_id, feature_id)
);

CREATE TABLE subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  plan_id UUID REFERENCES plans(id),
  status TEXT CHECK (status IN ('ACTIVE', 'EXPIRED')) DEFAULT 'ACTIVE',
  current_period_end TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE usage_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID REFERENCES plans(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  limit_value INTEGER NOT NULL,
  UNIQUE(plan_id, key)
);

CREATE TABLE usage_tracking (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  used_value INTEGER DEFAULT 0,
  UNIQUE(org_id, key)
);

CREATE TABLE projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ================================
-- INDEXES
-- ================================
CREATE INDEX idx_users_org_id ON users(org_id);
CREATE INDEX idx_projects_org_id ON projects(org_id);
CREATE INDEX idx_subscriptions_org_id ON subscriptions(org_id);
CREATE INDEX idx_usage_tracking_org_id ON usage_tracking(org_id);

-- ================================
-- FUNCTION
-- ================================
CREATE OR REPLACE FUNCTION increment_usage(p_org_id UUID, p_key TEXT)
RETURNS INTEGER AS $$
DECLARE
  new_value INTEGER;
BEGIN
  UPDATE usage_tracking
  SET used_value = used_value + 1
  WHERE org_id = p_org_id AND key = p_key
  RETURNING used_value INTO new_value;

  RETURN new_value;
END;
$$ LANGUAGE plpgsql;

-- ================================
-- GRANTS (CRITICAL FIX)
-- ================================
GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

-- ================================
-- ENABLE RLS
-- ================================
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage_tracking ENABLE ROW LEVEL SECURITY;

-- ================================
-- POLICIES (SAFE DEFAULTS)
-- ================================

-- Organizations
CREATE POLICY "org_read"
ON organizations
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "org_insert"
ON organizations
FOR INSERT
TO authenticated
WITH CHECK (true);

-- Users
CREATE POLICY "users_read"
ON users
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "users_insert"
ON users
FOR INSERT
TO authenticated
WITH CHECK (true);

CREATE POLICY "users_update"
ON users
FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

-- Projects
CREATE POLICY "projects_all"
ON projects
FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

-- Subscriptions
CREATE POLICY "subscriptions_read"
ON subscriptions
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "subscriptions_insert"
ON subscriptions
FOR INSERT
TO authenticated
WITH CHECK (true);

-- Plans (public read)
CREATE POLICY "plans_read"
ON plans
FOR SELECT
TO authenticated
USING (true);

-- Features (public read)
CREATE POLICY "features_read"
ON features
FOR SELECT
TO authenticated
USING (true);

-- Plan features (public read)
CREATE POLICY "plan_features_read"
ON plan_features
FOR SELECT
TO authenticated
USING (true);

-- Usage limits (public read)
CREATE POLICY "usage_limits_read"
ON usage_limits
FOR SELECT
TO authenticated
USING (true);

-- Usage tracking
CREATE POLICY "usage_tracking_all"
ON usage_tracking
FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

-- ================================
-- SEED DATA
-- ================================

INSERT INTO plans (id, name) VALUES
  ('00000000-0000-0000-0000-000000000001', 'FREE'),
  ('00000000-0000-0000-0000-000000000002', 'PRO');

INSERT INTO features (id, key) VALUES
  ('00000000-0000-0000-0000-000000000010', 'CREATE_PROJECT'),
  ('00000000-0000-0000-0000-000000000011', 'ADD_MEMBER'),
  ('00000000-0000-0000-0000-000000000012', 'VIEW_ANALYTICS'),
  ('00000000-0000-0000-0000-000000000013', 'PRIORITY_SUPPORT');

INSERT INTO plan_features (id, plan_id, feature_id, enabled) VALUES
  -- FREE
  ('00000000-0000-0000-0000-000000000100', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000010', true),
  ('00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000011', false),

  -- PRO
  ('00000000-0000-0000-0000-000000000200', '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000010', true),
  ('00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000011', true);

INSERT INTO usage_limits (id, plan_id, key, limit_value) VALUES
  ('00000000-0000-0000-0000-000000000300', '00000000-0000-0000-0000-000000000001', 'PROJECT_COUNT', 2),
  ('00000000-0000-0000-0000-000000000400', '00000000-0000-0000-0000-000000000002', 'PROJECT_COUNT', 10);
