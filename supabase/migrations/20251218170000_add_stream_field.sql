-- Add stream field to student_applicants table
ALTER TABLE public.student_applicants
ADD COLUMN IF NOT EXISTS stream TEXT DEFAULT 'Aided';

-- Add stream field to students table
ALTER TABLE public.students
ADD COLUMN IF NOT EXISTS stream TEXT DEFAULT 'Aided';

-- Note: Check constraints would require dropping them first if they exist
-- For flexibility, we'll handle validation in the application layer
-- Valid streams: 'Aided', 'Shift-I', 'Shift-II'
