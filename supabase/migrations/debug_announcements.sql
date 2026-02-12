-- Check if RLS is enabled on announcements
SELECT tablename, rowsecurity FROM pg_tables WHERE tablename = 'announcements';

-- Check policies on announcements
SELECT * FROM pg_policies WHERE tablename = 'announcements';

-- Count total announcements
SELECT COUNT(*) FROM announcements;

-- Show content of latest 5 announcements
SELECT id, title, priority, created_at FROM announcements ORDER BY created_at DESC LIMIT 5;

-- Enable public read access if not present (Fix attempt)
-- This policy allows anyone (even unauthenticated users) to READ announcements
CREATE POLICY "Public can view announcements" 
ON announcements FOR SELECT 
USING (true);

-- Ensure RLS is enabled (best practice)
ALTER TABLE announcements ENABLE ROW LEVEL SECURITY;
