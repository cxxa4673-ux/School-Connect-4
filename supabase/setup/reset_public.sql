/*
# ============================================================================
# OPTIONAL — Clean slate for the public schema.
# ============================================================================
# KAB HI USE KARNA:
#   Sirf tab jab project FRESH hai ya usme aapka koi real user data nahi hai.
#   Ye public schema ki SAARI tables/data hata deta hai. Uske baad
#   dashboard_setup.sql dobara run karo.
#
# Kab chahiye: agar pichli baar setup beech me fail hua tha aur ab purani
# half-baked tables naye setup ke raaste me aayen (e.g. "column does not
# exist" type errors).
# ============================================================================
*/
DROP SCHEMA public CASCADE;
CREATE SCHEMA public;
GRANT ALL ON SCHEMA public TO anon, authenticated, service_role;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
-- Make sure every table created in this schema (by the dashboard setup)
-- gets the standard role grants, even if the platform defaults were tied
-- to the dropped schema.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
