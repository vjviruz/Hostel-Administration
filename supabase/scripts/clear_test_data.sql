-- Clear test data while preserving admin accounts
-- Run this in Supabase SQL Editor to reset the system for fresh testing

-- Clear student-related data (order matters due to foreign keys)
DELETE FROM attendance;
DELETE FROM leaves;
DELETE FROM visitors;
DELETE FROM fees;

-- Clear student applicants
DELETE FROM student_applicants;

-- Clear students
DELETE FROM students;

-- Reset room occupancy counts
UPDATE rooms SET occupied_count = 0, status = 'available';

-- Clear audit_ledger records
TRUNCATE TABLE audit_ledger RESTART IDENTITY;

-- Clean up user_roles for students
DELETE FROM user_roles WHERE role = 'student';

-- Delete student users from auth.users (keeping admin and warden users)
DELETE FROM auth.users 
WHERE id NOT IN (
    SELECT user_id FROM user_roles WHERE role IN ('admin', 'warden')
);

-- Clean up orphaned profiles
DELETE FROM profiles 
WHERE id NOT IN (SELECT id FROM auth.users);

-- Verify cleanup
SELECT 'Remaining auth users:' as info, COUNT(*) as count FROM auth.users
UNION ALL
SELECT 'Remaining user_roles:', COUNT(*) FROM user_roles
UNION ALL
SELECT 'Remaining students:', COUNT(*) FROM students
UNION ALL
SELECT 'Remaining applicants:', COUNT(*) FROM student_applicants
UNION ALL
SELECT 'Audit records:', COUNT(*) FROM audit_ledger;
