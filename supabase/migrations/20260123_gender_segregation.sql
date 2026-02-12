-- =====================================================
-- GENDER SEGREGATION MIGRATION
-- =====================================================

-- 1. Add 'hostel_type' to 'hostels' table
ALTER TABLE public.hostels 
ADD COLUMN IF NOT EXISTS type TEXT NOT NULL DEFAULT 'boys' 
CHECK (type IN ('boys', 'girls', 'co-ed'));

-- 2. Add 'gender' to 'students' table
ALTER TABLE public.students 
ADD COLUMN IF NOT EXISTS gender TEXT NOT NULL DEFAULT 'male' 
CHECK (gender IN ('male', 'female', 'other'));

-- 3. Add 'gender' to 'student_applicants' table
ALTER TABLE public.student_applicants 
ADD COLUMN IF NOT EXISTS gender TEXT NOT NULL DEFAULT 'male' 
CHECK (gender IN ('male', 'female', 'other'));

-- 4. Update 'create-student-user' function logic (handled in code, but ensuring DB accepts it)
-- No SQL change needed for function logic usually, unless it inserts into strict columns
-- Since we added DEFAULTs, existing inserts won't break, but we should update the inserts in the Edge Function later.
