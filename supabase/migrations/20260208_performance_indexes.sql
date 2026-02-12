-- Performance Optimization: Add Indexes on Frequently Queried Columns
-- This migration adds indexes to improve query performance across the application

-- Hostel and Room relationships (for N+1 query optimization)
CREATE INDEX IF NOT EXISTS idx_rooms_hostel_id ON rooms(hostel_id);
CREATE INDEX IF NOT EXISTS idx_students_hostel_id ON students(hostel_id);
CREATE INDEX IF NOT EXISTS idx_students_room_id ON students(room_id);

-- Fee queries (for dashboard and fee management)
CREATE INDEX IF NOT EXISTS idx_fees_student_id ON fees(student_id);
CREATE INDEX IF NOT EXISTS idx_fees_paid ON fees(paid);
CREATE INDEX IF NOT EXISTS idx_fees_student_paid ON fees(student_id, paid); -- Composite index for common queries

-- Leave queries (for dashboard and leave management)
CREATE INDEX IF NOT EXISTS idx_leaves_student_id ON leaves(student_id);
CREATE INDEX IF NOT EXISTS idx_leaves_status ON leaves(status);
CREATE INDEX IF NOT EXISTS idx_leaves_student_status ON leaves(student_id, status); -- Composite index

-- User roles lookup (for auth checks)
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_role ON user_roles(role);

-- Profile queries (for warden hostel lookup)
CREATE INDEX IF NOT EXISTS idx_profiles_hostel_id ON profiles(hostel_id);

-- Attendance queries
CREATE INDEX IF NOT EXISTS idx_attendance_student_id ON attendance(student_id);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(date);

-- Visitors queries
CREATE INDEX IF NOT EXISTS idx_visitors_student_id ON visitors(student_id);

-- Announcements queries
CREATE INDEX IF NOT EXISTS idx_announcements_created_at ON announcements(created_at DESC);

-- Audit ledger queries (for blockchain verification)
CREATE INDEX IF NOT EXISTS idx_audit_ledger_table_name ON audit_ledger(table_name);
CREATE INDEX IF NOT EXISTS idx_audit_ledger_created_at ON audit_ledger(created_at DESC);

-- Transfer requests queries
CREATE INDEX IF NOT EXISTS idx_transfer_requests_student_id ON transfer_requests(student_id);
CREATE INDEX IF NOT EXISTS idx_transfer_requests_status ON transfer_requests(status);

-- Comment: These indexes will significantly improve query performance, especially:
-- 1. JOIN operations between tables (rooms-hostels, students-fees, students-leaves)
-- 2. WHERE clause filtering (paid status, leave status, dates)
-- 3. ORDER BY operations (created_at DESC for recent records)
-- 4. Composite indexes for common query patterns (student_id + status)
