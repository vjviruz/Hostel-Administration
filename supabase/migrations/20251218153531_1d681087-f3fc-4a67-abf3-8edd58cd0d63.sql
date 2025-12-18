-- Add year field to students table
ALTER TABLE public.students
ADD COLUMN IF NOT EXISTS year INTEGER DEFAULT 1;

-- Create student_applicants table for students who applied but not yet assigned
CREATE TABLE IF NOT EXISTS public.student_applicants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reg_no TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT NOT NULL,
  department TEXT NOT NULL,
  year INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'pending',
  applied_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Enable RLS on student_applicants
ALTER TABLE public.student_applicants ENABLE ROW LEVEL SECURITY;

-- Only admins can manage student applicants
CREATE POLICY "Admins can manage student applicants"
ON public.student_applicants
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- Wardens can view applicants (for reference)
CREATE POLICY "Wardens can view student applicants"
ON public.student_applicants
FOR SELECT
USING (has_role(auth.uid(), 'warden'::app_role));

-- Update rooms table to require hostel_id for admin-only creation
-- Rooms should only be viewable by admin/warden of that hostel

-- Drop existing policies on rooms that allow everyone
DROP POLICY IF EXISTS "Everyone can view rooms" ON public.rooms;

-- Create new policy for rooms - only admin and warden of that hostel can view
CREATE POLICY "Admin can view all rooms"
ON public.rooms
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Wardens can view rooms in their hostel"
ON public.rooms
FOR SELECT
USING (
  has_role(auth.uid(), 'warden'::app_role) 
  AND hostel_id IN (
    SELECT hostel_id FROM public.profiles WHERE id = auth.uid()
  )
);

-- Only admins can create/update/delete rooms
DROP POLICY IF EXISTS "Admins and wardens can manage rooms" ON public.rooms;

CREATE POLICY "Only admins can manage rooms"
ON public.rooms
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));