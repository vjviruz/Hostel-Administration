-- Create role enum
CREATE TYPE public.app_role AS ENUM ('admin', 'warden', 'student');

-- Create user_roles table for role-based access control
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  UNIQUE(user_id, role)
);

-- Enable RLS on user_roles
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Security definer function to check roles
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- RLS policies for user_roles
CREATE POLICY "Users can view their own roles"
ON public.user_roles FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all roles"
ON public.user_roles FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

-- Create profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT,
  department TEXT,
  photo_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Create students table
CREATE TABLE public.students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE NOT NULL,
  reg_no TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT NOT NULL,
  department TEXT NOT NULL,
  room_id UUID,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;

-- Create rooms table
CREATE TABLE public.rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_number TEXT UNIQUE NOT NULL,
  floor INTEGER NOT NULL,
  capacity INTEGER NOT NULL DEFAULT 2,
  occupied_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'occupied', 'maintenance')),
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;

-- Add foreign key for students to rooms
ALTER TABLE public.students ADD CONSTRAINT fk_students_room
  FOREIGN KEY (room_id) REFERENCES public.rooms(id) ON DELETE SET NULL;

-- Create fees table
CREATE TABLE public.fees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES public.students(id) ON DELETE CASCADE NOT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  due_date DATE NOT NULL,
  paid BOOLEAN DEFAULT false NOT NULL,
  paid_at TIMESTAMPTZ,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE public.fees ENABLE ROW LEVEL SECURITY;

-- Create leaves table
CREATE TABLE public.leaves (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES public.students(id) ON DELETE CASCADE NOT NULL,
  from_date DATE NOT NULL,
  to_date DATE NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE public.leaves ENABLE ROW LEVEL SECURITY;

-- Create visitors table
CREATE TABLE public.visitors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES public.students(id) ON DELETE CASCADE NOT NULL,
  visitor_name TEXT NOT NULL,
  visitor_phone TEXT,
  relationship TEXT,
  purpose TEXT,
  visit_date DATE NOT NULL,
  check_in_time TIME,
  check_out_time TIME,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE public.visitors ENABLE ROW LEVEL SECURITY;

-- Create announcements table
CREATE TABLE public.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  expires_at TIMESTAMPTZ
);

ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

-- Create attendance table
CREATE TABLE public.attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES public.students(id) ON DELETE CASCADE NOT NULL,
  date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('present', 'absent', 'leave')),
  marked_by UUID REFERENCES auth.users(id) NOT NULL,
  marked_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  UNIQUE(student_id, date)
);

ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;

-- RLS Policies for profiles
CREATE POLICY "Users can view their own profile"
ON public.profiles FOR SELECT
USING (auth.uid() = id);

CREATE POLICY "Admins and wardens can view all profiles"
ON public.profiles FOR SELECT
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'warden'));

CREATE POLICY "Users can update their own profile"
ON public.profiles FOR UPDATE
USING (auth.uid() = id);

-- RLS Policies for students
CREATE POLICY "Students can view their own data"
ON public.students FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Admins and wardens can view all students"
ON public.students FOR SELECT
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'warden'));

CREATE POLICY "Admins and wardens can manage students"
ON public.students FOR ALL
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'warden'));

-- RLS Policies for rooms
CREATE POLICY "Everyone can view rooms"
ON public.rooms FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Admins and wardens can manage rooms"
ON public.rooms FOR ALL
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'warden'));

-- RLS Policies for fees
CREATE POLICY "Students can view their own fees"
ON public.fees FOR SELECT
USING (student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid()));

CREATE POLICY "Admins and wardens can manage fees"
ON public.fees FOR ALL
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'warden'));

-- RLS Policies for leaves
CREATE POLICY "Students can view their own leaves"
ON public.leaves FOR SELECT
USING (student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid()));

CREATE POLICY "Students can create their own leaves"
ON public.leaves FOR INSERT
WITH CHECK (student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid()));

CREATE POLICY "Admins and wardens can manage leaves"
ON public.leaves FOR ALL
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'warden'));

-- RLS Policies for visitors
CREATE POLICY "Students can manage their own visitors"
ON public.visitors FOR ALL
USING (student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid()));

CREATE POLICY "Admins and wardens can view all visitors"
ON public.visitors FOR SELECT
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'warden'));

-- RLS Policies for announcements
CREATE POLICY "Everyone can view active announcements"
ON public.announcements FOR SELECT
TO authenticated
USING (expires_at IS NULL OR expires_at > now());

CREATE POLICY "Admins and wardens can manage announcements"
ON public.announcements FOR ALL
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'warden'));

-- RLS Policies for attendance
CREATE POLICY "Students can view their own attendance"
ON public.attendance FOR SELECT
USING (student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid()));

CREATE POLICY "Admins and wardens can manage attendance"
ON public.attendance FOR ALL
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'warden'));

-- Trigger to update room occupancy when student is assigned
CREATE OR REPLACE FUNCTION public.update_room_occupancy()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- If room assignment is being added or changed
  IF (TG_OP = 'INSERT' AND NEW.room_id IS NOT NULL) OR 
     (TG_OP = 'UPDATE' AND OLD.room_id IS DISTINCT FROM NEW.room_id AND NEW.room_id IS NOT NULL) THEN
    UPDATE public.rooms
    SET occupied_count = (
      SELECT COUNT(*) FROM public.students WHERE room_id = NEW.room_id
    ),
    status = CASE
      WHEN (SELECT COUNT(*) FROM public.students WHERE room_id = NEW.room_id) >= capacity THEN 'occupied'
      ELSE 'available'
    END,
    updated_at = now()
    WHERE id = NEW.room_id;
  END IF;

  -- If room assignment is being removed
  IF (TG_OP = 'DELETE' AND OLD.room_id IS NOT NULL) OR 
     (TG_OP = 'UPDATE' AND OLD.room_id IS NOT NULL AND NEW.room_id IS DISTINCT FROM OLD.room_id) THEN
    UPDATE public.rooms
    SET occupied_count = (
      SELECT COUNT(*) FROM public.students WHERE room_id = OLD.room_id
    ),
    status = CASE
      WHEN (SELECT COUNT(*) FROM public.students WHERE room_id = OLD.room_id) >= capacity THEN 'occupied'
      ELSE 'available'
    END,
    updated_at = now()
    WHERE id = OLD.room_id;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trigger_update_room_occupancy
AFTER INSERT OR UPDATE OR DELETE ON public.students
FOR EACH ROW
EXECUTE FUNCTION public.update_room_occupancy();

-- Function to handle new user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Insert into profiles
  INSERT INTO public.profiles (id, full_name, email, phone, department)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    COALESCE(NEW.raw_user_meta_data->>'department', '')
  );

  -- Check if this is a student signup
  IF NEW.raw_user_meta_data->>'role' = 'student' THEN
    -- Insert into user_roles
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'student');

    -- Insert into students table
    INSERT INTO public.students (
      user_id,
      reg_no,
      full_name,
      email,
      phone,
      department
    ) VALUES (
      NEW.id,
      NEW.raw_user_meta_data->>'reg_no',
      COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
      NEW.email,
      COALESCE(NEW.raw_user_meta_data->>'phone', ''),
      COALESCE(NEW.raw_user_meta_data->>'department', '')
    );
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_user();

-- Insert hardcoded admin (password: admin123 - user should change this)
DO $$
DECLARE
  admin_user_id UUID;
BEGIN
  -- Note: This creates a user in auth.users which will trigger the handle_new_user function
  -- However, for the initial admin, we need to set the role manually
  -- The actual user creation should be done via Supabase dashboard or auth API
  -- This is just a placeholder to show the structure
  
  -- Create sample rooms for demo
  INSERT INTO public.rooms (room_number, floor, capacity) VALUES
  ('101', 1, 2),
  ('102', 1, 2),
  ('103', 1, 3),
  ('201', 2, 2),
  ('202', 2, 2),
  ('203', 2, 3);
END $$;