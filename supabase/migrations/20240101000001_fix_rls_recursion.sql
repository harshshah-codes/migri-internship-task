-- Fix infinite recursion in RLS policies
-- Create SECURITY DEFINER function to get user's org_id without triggering RLS

DROP FUNCTION IF EXISTS get_user_org_id(UUID);

CREATE OR REPLACE FUNCTION get_user_org_id(p_user_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org_id UUID;
BEGIN
  SELECT org_id INTO v_org_id FROM users WHERE id = p_user_id;
  RETURN v_org_id;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$$;

-- Update policies to use the helper function instead of subqueries on users table

-- Organizations
DROP POLICY IF EXISTS "Users can view their org" ON organizations;
CREATE POLICY "Users can view their org"
  ON organizations FOR SELECT TO authenticated
  USING (id = get_user_org_id(auth.uid()));

DROP POLICY IF EXISTS "Users can create orgs" ON organizations;
CREATE POLICY "Users can create orgs"
  ON organizations FOR INSERT TO authenticated
  WITH CHECK (true);

-- Users
DROP POLICY IF EXISTS "Users can view users in their org" ON users;
CREATE POLICY "Users can view users in their org"
  ON users FOR SELECT TO authenticated
  USING (org_id = get_user_org_id(auth.uid()));

DROP POLICY IF EXISTS "Users can create users in their org" ON users;
CREATE POLICY "Users can create users in their org"
  ON users FOR INSERT TO authenticated
  WITH CHECK (org_id = get_user_org_id(auth.uid()));

DROP POLICY IF EXISTS "Users can update their own profile" ON users;
CREATE POLICY "Users can update their own profile"
  ON users FOR UPDATE TO authenticated
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- Subscriptions
DROP POLICY IF EXISTS "Users can view their subscriptions" ON subscriptions;
CREATE POLICY "Users can view their subscriptions"
  ON subscriptions FOR SELECT TO authenticated
  USING (org_id = get_user_org_id(auth.uid()));

DROP POLICY IF EXISTS "Users can create subscriptions" ON subscriptions;
CREATE POLICY "Users can create subscriptions"
  ON subscriptions FOR INSERT TO authenticated
  WITH CHECK (org_id = get_user_org_id(auth.uid()));

-- Usage tracking
DROP POLICY IF EXISTS "Users can view usage tracking" ON usage_tracking;
CREATE POLICY "Users can view usage tracking"
  ON usage_tracking FOR SELECT TO authenticated
  USING (org_id = get_user_org_id(auth.uid()));

DROP POLICY IF EXISTS "Users can update usage tracking" ON usage_tracking;
CREATE POLICY "Users can update usage tracking"
  ON usage_tracking FOR UPDATE TO authenticated
  USING (org_id = get_user_org_id(auth.uid()))
  WITH CHECK (org_id = get_user_org_id(auth.uid()));

-- Projects
DROP POLICY IF EXISTS "Users can view their projects" ON projects;
CREATE POLICY "Users can view their projects"
  ON projects FOR SELECT TO authenticated
  USING (org_id = get_user_org_id(auth.uid()));

DROP POLICY IF EXISTS "Users can create projects" ON projects;
CREATE POLICY "Users can create projects"
  ON projects FOR INSERT TO authenticated
  WITH CHECK (org_id = get_user_org_id(auth.uid()));

DROP POLICY IF EXISTS "Users can update their projects" ON projects;
CREATE POLICY "Users can update their projects"
  ON projects FOR UPDATE TO authenticated
  USING (org_id = get_user_org_id(auth.uid()))
  WITH CHECK (org_id = get_user_org_id(auth.uid()));

DROP POLICY IF EXISTS "Users can delete their projects" ON projects;
CREATE POLICY "Users can delete their projects"
  ON projects FOR DELETE TO authenticated
  USING (org_id = get_user_org_id(auth.uid()));

-- Grant execute on the helper function
GRANT EXECUTE ON FUNCTION get_user_org_id(UUID) TO authenticated;
