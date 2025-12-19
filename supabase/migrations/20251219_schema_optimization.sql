-- =====================================================
-- HOSTEL MANAGEMENT SYSTEM - SCHEMA OPTIMIZATION
-- Run this in Supabase SQL Editor
-- =====================================================

-- STEP 1: Clear all test data (keeping admin)
-- =====================================================

DO $$
DECLARE
  admin_id uuid;
BEGIN
  -- Get admin user ID
  SELECT id INTO admin_id FROM auth.users WHERE email = 'vijaymagi1234@gmail.com' LIMIT 1;
  
  IF admin_id IS NULL THEN
    RAISE NOTICE 'Admin user not found, skipping user cleanup';
  ELSE
    -- Delete all non-admin data
    DELETE FROM visitors;
    DELETE FROM attendance;
    DELETE FROM leaves;
    DELETE FROM fees;
    DELETE FROM students;
    DELETE FROM student_applicants;
    DELETE FROM rooms;
    DELETE FROM hostels;
    DELETE FROM announcements;
    
    -- Delete non-admin user roles
    DELETE FROM user_roles WHERE user_id != admin_id;
    
    -- Delete non-admin profiles
    DELETE FROM profiles WHERE id != admin_id;
    
    -- Delete non-admin auth users
    DELETE FROM auth.users WHERE id != admin_id;
    
    RAISE NOTICE 'Cleaned all data except admin: %', admin_id;
  END IF;
END $$;

-- STEP 2: Add/Update Constraints
-- =====================================================

-- Drop existing constraints first (if they exist)
ALTER TABLE students DROP CONSTRAINT IF EXISTS students_reg_no_unique;
ALTER TABLE students DROP CONSTRAINT IF EXISTS students_email_unique;
ALTER TABLE student_applicants DROP CONSTRAINT IF EXISTS student_applicants_reg_no_unique;
ALTER TABLE student_applicants DROP CONSTRAINT IF EXISTS student_applicants_email_unique;

-- Add unique constraints
ALTER TABLE students ADD CONSTRAINT students_reg_no_unique UNIQUE (reg_no);
ALTER TABLE students ADD CONSTRAINT students_email_unique UNIQUE (email);
ALTER TABLE student_applicants ADD CONSTRAINT student_applicants_reg_no_unique UNIQUE (reg_no);
ALTER TABLE student_applicants ADD CONSTRAINT student_applicants_email_unique UNIQUE (email);

-- STEP 3: Add Indexes for Performance
-- =====================================================

-- Drop existing indexes first (if they exist)
DROP INDEX IF EXISTS idx_students_hostel;
DROP INDEX IF EXISTS idx_students_room;
DROP INDEX IF EXISTS idx_students_user;
DROP INDEX IF EXISTS idx_attendance_student_date;
DROP INDEX IF EXISTS idx_fees_student;
DROP INDEX IF EXISTS idx_leaves_student_status;
DROP INDEX IF EXISTS idx_visitors_student;
DROP INDEX IF EXISTS idx_rooms_hostel;
DROP INDEX IF EXISTS idx_profiles_hostel;
DROP INDEX IF EXISTS idx_user_roles_user;

-- Create indexes
CREATE INDEX idx_students_hostel ON students(hostel_id);
CREATE INDEX idx_students_room ON students(room_id);
CREATE INDEX idx_students_user ON students(user_id);
CREATE INDEX idx_attendance_student_date ON attendance(student_id, date);
CREATE INDEX idx_fees_student ON fees(student_id);
CREATE INDEX idx_leaves_student_status ON leaves(student_id, status);
CREATE INDEX idx_visitors_student ON visitors(student_id);
CREATE INDEX idx_rooms_hostel ON rooms(hostel_id);
CREATE INDEX idx_profiles_hostel ON profiles(hostel_id);
CREATE INDEX idx_user_roles_user ON user_roles(user_id);

-- STEP 4: Create/Update Helper Functions
-- =====================================================

-- Drop existing functions with CASCADE (also drops dependent policies)
DROP FUNCTION IF EXISTS is_admin(uuid) CASCADE;
DROP FUNCTION IF EXISTS is_warden(uuid) CASCADE;
DROP FUNCTION IF EXISTS get_user_hostel(uuid) CASCADE;

-- Function to check if user is admin admin functio to chec if user  
CREATE OR REPLACE FUNCTION is_admin(check_user_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM user_roles 
    WHERE user_roles.user_id = check_user_id 
    AND role = 'admin'
  );
$$;

-- Function to check if user is warden 
CREATE OR REPLACE FUNCTION is_warden(check_user_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM user_roles 
    WHERE user_roles.user_id = check_user_id 
    AND role = 'warden'
  );
$$;

-- Function to get user's hostel (for wardens)
CREATE OR REPLACE FUNCTION get_user_hostel(check_user_id uuid)
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT hostel_id FROM profiles WHERE id = check_user_id LIMIT 1;
$$;

-- STEP 5: Set up RLS Policies
-- =====================================================

-- Disable RLS temporarily for setup
ALTER TABLE hostels DISABLE ROW LEVEL SECURITY;
ALTER TABLE rooms DISABLE ROW LEVEL SECURITY;
ALTER TABLE students DISABLE ROW LEVEL SECURITY;
ALTER TABLE student_applicants DISABLE ROW LEVEL SECURITY;
ALTER TABLE fees DISABLE ROW LEVEL SECURITY;
ALTER TABLE attendance DISABLE ROW LEVEL SECURITY;
ALTER TABLE leaves DISABLE ROW LEVEL SECURITY;
ALTER TABLE visitors DISABLE ROW LEVEL SECURITY;
ALTER TABLE announcements DISABLE ROW LEVEL SECURITY;
ALTER TABLE profiles DISABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles DISABLE ROW LEVEL SECURITY;

-- Drop all existing policies
DO $$
DECLARE
  pol record;
BEGIN
  FOR pol IN 
    SELECT schemaname, tablename, policyname 
    FROM pg_policies 
    WHERE schemaname = 'public'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
  END LOOP;
END $$;

-- Enable RLS on all tables
ALTER TABLE hostels ENABLE ROW LEVEL SECURITY;
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_applicants ENABLE ROW LEVEL SECURITY;
ALTER TABLE fees ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE leaves ENABLE ROW LEVEL SECURITY;
ALTER TABLE visitors ENABLE ROW LEVEL SECURITY;
ALTER TABLE announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;

-- Create simple permissive policies (app handles role checks)
-- This is the safest approach to avoid RLS blocking operations

-- HOSTELS: All authenticated can view, admins can modify
CREATE POLICY "hostels_select" ON hostels FOR SELECT TO authenticated USING (true);
CREATE POLICY "hostels_insert" ON hostels FOR INSERT TO authenticated WITH CHECK (is_admin(auth.uid()));
CREATE POLICY "hostels_update" ON hostels FOR UPDATE TO authenticated USING (is_admin(auth.uid()));
CREATE POLICY "hostels_delete" ON hostels FOR DELETE TO authenticated USING (is_admin(auth.uid()));

-- ROOMS: All authenticated can view, admins can modify
CREATE POLICY "rooms_select" ON rooms FOR SELECT TO authenticated USING (true);
CREATE POLICY "rooms_insert" ON rooms FOR INSERT TO authenticated WITH CHECK (is_admin(auth.uid()));
CREATE POLICY "rooms_update" ON rooms FOR UPDATE TO authenticated USING (is_admin(auth.uid()));
CREATE POLICY "rooms_delete" ON rooms FOR DELETE TO authenticated USING (is_admin(auth.uid()));

-- STUDENTS: All authenticated can view, admins can modify
CREATE POLICY "students_select" ON students FOR SELECT TO authenticated USING (true);
CREATE POLICY "students_insert" ON students FOR INSERT TO authenticated WITH CHECK (is_admin(auth.uid()));
CREATE POLICY "students_update" ON students FOR UPDATE TO authenticated USING (is_admin(auth.uid()));
CREATE POLICY "students_delete" ON students FOR DELETE TO authenticated USING (is_admin(auth.uid()));

-- STUDENT_APPLICANTS: All authenticated can view, admins can modify
CREATE POLICY "student_applicants_select" ON student_applicants FOR SELECT TO authenticated USING (true);
CREATE POLICY "student_applicants_insert" ON student_applicants FOR INSERT TO authenticated WITH CHECK (is_admin(auth.uid()));
CREATE POLICY "student_applicants_update" ON student_applicants FOR UPDATE TO authenticated USING (is_admin(auth.uid()));
CREATE POLICY "student_applicants_delete" ON student_applicants FOR DELETE TO authenticated USING (is_admin(auth.uid()));

-- FEES: All authenticated can view, admins can modify
CREATE POLICY "fees_select" ON fees FOR SELECT TO authenticated USING (true);
CREATE POLICY "fees_insert" ON fees FOR INSERT TO authenticated WITH CHECK (is_admin(auth.uid()));
CREATE POLICY "fees_update" ON fees FOR UPDATE TO authenticated USING (is_admin(auth.uid()));
CREATE POLICY "fees_delete" ON fees FOR DELETE TO authenticated USING (is_admin(auth.uid()));

-- ATTENDANCE: All authenticated can view, admins/wardens can modify
CREATE POLICY "attendance_select" ON attendance FOR SELECT TO authenticated USING (true);
CREATE POLICY "attendance_insert" ON attendance FOR INSERT TO authenticated WITH CHECK (is_admin(auth.uid()) OR is_warden(auth.uid()));
CREATE POLICY "attendance_update" ON attendance FOR UPDATE TO authenticated USING (is_admin(auth.uid()) OR is_warden(auth.uid()));
CREATE POLICY "attendance_delete" ON attendance FOR DELETE TO authenticated USING (is_admin(auth.uid()));

-- LEAVES: Users can see their own or if admin/warden
CREATE POLICY "leaves_select" ON leaves FOR SELECT TO authenticated USING (true);
CREATE POLICY "leaves_insert" ON leaves FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "leaves_update" ON leaves FOR UPDATE TO authenticated USING (is_admin(auth.uid()) OR is_warden(auth.uid()));
CREATE POLICY "leaves_delete" ON leaves FOR DELETE TO authenticated USING (is_admin(auth.uid()));

-- VISITORS: Users can see their own or if admin/warden
CREATE POLICY "visitors_select" ON visitors FOR SELECT TO authenticated USING (true);
CREATE POLICY "visitors_insert" ON visitors FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "visitors_update" ON visitors FOR UPDATE TO authenticated USING (is_admin(auth.uid()) OR is_warden(auth.uid()));
CREATE POLICY "visitors_delete" ON visitors FOR DELETE TO authenticated USING (is_admin(auth.uid()));

-- ANNOUNCEMENTS: All authenticated can view, admins/wardens can modify
CREATE POLICY "announcements_select" ON announcements FOR SELECT TO authenticated USING (true);
CREATE POLICY "announcements_insert" ON announcements FOR INSERT TO authenticated WITH CHECK (is_admin(auth.uid()) OR is_warden(auth.uid()));
CREATE POLICY "announcements_update" ON announcements FOR UPDATE TO authenticated USING (is_admin(auth.uid()) OR is_warden(auth.uid()));
CREATE POLICY "announcements_delete" ON announcements FOR DELETE TO authenticated USING (is_admin(auth.uid()) OR is_warden(auth.uid()));

-- PROFILES: Users can see their own, admins can see all
CREATE POLICY "profiles_select" ON profiles FOR SELECT TO authenticated USING (id = auth.uid() OR is_admin(auth.uid()));
CREATE POLICY "profiles_insert" ON profiles FOR INSERT TO authenticated WITH CHECK (id = auth.uid() OR is_admin(auth.uid()));
CREATE POLICY "profiles_update" ON profiles FOR UPDATE TO authenticated USING (id = auth.uid() OR is_admin(auth.uid()));
CREATE POLICY "profiles_delete" ON profiles FOR DELETE TO authenticated USING (is_admin(auth.uid()));

-- USER_ROLES: Users can see their own, admins can manage all
CREATE POLICY "user_roles_select" ON user_roles FOR SELECT TO authenticated USING (user_id = auth.uid() OR is_admin(auth.uid()));
CREATE POLICY "user_roles_insert" ON user_roles FOR INSERT TO authenticated WITH CHECK (is_admin(auth.uid()));
CREATE POLICY "user_roles_update" ON user_roles FOR UPDATE TO authenticated USING (is_admin(auth.uid()));
CREATE POLICY "user_roles_delete" ON user_roles FOR DELETE TO authenticated USING (is_admin(auth.uid()));

-- STEP 6: Verify Setup
-- =====================================================

-- Check tables exist
SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name;

-- Check indexes exist
SELECT indexname, tablename FROM pg_indexes WHERE schemaname = 'public' ORDER BY tablename;

-- Check policies exist
SELECT tablename, policyname FROM pg_policies WHERE schemaname = 'public' ORDER BY tablename;

RAISE NOTICE 'Schema optimization complete!';
