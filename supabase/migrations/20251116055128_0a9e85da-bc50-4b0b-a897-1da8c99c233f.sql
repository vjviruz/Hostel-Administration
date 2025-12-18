-- Create hostels table
CREATE TABLE public.hostels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  address TEXT,
  capacity INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.hostels ENABLE ROW LEVEL SECURITY;

-- Admins can manage hostels
CREATE POLICY "Admins can manage hostels"
ON public.hostels
FOR ALL
USING (has_role(auth.uid(), 'admin'));

-- Everyone authenticated can view hostels
CREATE POLICY "Authenticated users can view hostels"
ON public.hostels
FOR SELECT
USING (auth.role() = 'authenticated');

-- Add hostel_id to students table
ALTER TABLE public.students
ADD COLUMN hostel_id UUID REFERENCES public.hostels(id);

-- Add hostel_id to rooms table
ALTER TABLE public.rooms
ADD COLUMN hostel_id UUID REFERENCES public.hostels(id);

-- Update profiles to use hostel_id instead of hostel_assigned text
ALTER TABLE public.profiles
ADD COLUMN hostel_id UUID REFERENCES public.hostels(id);

-- Create index for better performance
CREATE INDEX idx_students_hostel_id ON public.students(hostel_id);
CREATE INDEX idx_rooms_hostel_id ON public.rooms(hostel_id);
CREATE INDEX idx_profiles_hostel_id ON public.profiles(hostel_id);