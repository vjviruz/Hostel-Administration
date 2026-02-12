-- =====================================================
-- HOSTEL MANAGEMENT SYSTEM - CREATE ADMIN SCRIPT
-- Run this in Supabase SQL Editor
-- =====================================================
-- INSTRUCTIONS:
-- 1. Create a new user manually in the Supabase Dashboard -> Authentication -> Users.
--    OR sign up via the app (if signup is allowed).
-- 2. Copy the User UUID (UID) of the new user.
-- 3. Replace 'YOUR_USER_ID_HERE' below with that UUID.
-- 4. Run this script.

DO $$
DECLARE
  target_user_id UUID := 'YOUR_USER_ID_HERE'; -- <--- PASTE UUID HERE
BEGIN
  -- 1. Check if user exists in auth.users (optional safety check)
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = target_user_id) THEN
    RAISE EXCEPTION 'User % not found in auth.users. Please create the user first.', target_user_id;
  END IF;

  -- 2. Updates/Creates Profile (just in case trigger didn't run or we want to ensure data)
  -- Note: Trigger usually handles creation, so we assume profile exists or we update it.
  UPDATE public.profiles
  SET 
    -- full_name = 'Admin User', -- Optional: Update name if needed
    updated_at = now()
  WHERE id = target_user_id;

  -- 3. Insert Admin Role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (target_user_id, 'admin')
  ON CONFLICT (user_id, role) DO NOTHING;

  RAISE NOTICE 'SUCCESS: User % has been granted ADMIN privileges.', target_user_id;
END $$;
