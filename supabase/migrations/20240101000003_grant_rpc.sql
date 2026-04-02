-- Grant execute on increment_usage function
GRANT EXECUTE ON FUNCTION increment_usage(uuid, text) TO anon, authenticated, service_role;
