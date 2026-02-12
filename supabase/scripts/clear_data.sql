-- =====================================================
-- HOSTEL MANAGEMENT SYSTEM - CLEANUP SCRIPT
-- Run this in Supabase SQL Editor
-- =====================================================

DO $$
DECLARE
  admin_id uuid;
  target_email text := 'vijaymagi1234@gmail.com'; -- CHANGE THIS IF NEEDED
BEGIN
  -- Get admin user ID
  SELECT id INTO admin_id FROM auth.users WHERE email = target_email LIMIT 1;
  
  IF admin_id IS NULL THEN
    RAISE NOTICE 'Admin user (%) not found, skipping user cleanup', target_email;
  ELSE
    RAISE NOTICE 'Found Admin ID: %, proceeding with cleanup...', admin_id;

    -- 1. Delete all operational data
    DELETE FROM visitors;
    DELETE FROM attendance;
    DELETE FROM leaves;
    DELETE FROM fees;
    DELETE FROM students;
    DELETE FROM student_applicants;
    DELETE FROM rooms;
    DELETE FROM hostels;
    DELETE FROM announcements;
    
    -- 2. Delete non-admin user roles
    DELETE FROM user_roles WHERE user_id != admin_id;
    
    -- 3. Delete non-admin profiles
    DELETE FROM profiles WHERE id != admin_id;
    
    -- 4. Delete non-admin auth users
    DELETE FROM auth.users WHERE id != admin_id;
    
    RAISE NOTICE 'SUCCESS: Cleaned all data except for admin: %', target_email;
  END IF;
END $$;
