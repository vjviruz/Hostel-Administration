-- =====================================================
-- FIX: Grant Wardens permission to update student room assignments
-- =====================================================

-- Drop existing restrictive policy
DROP POLICY IF EXISTS "students_update" ON public.students;

-- Create new policy that allows BOTH Admins and Wardens to update students
CREATE POLICY "students_update" ON public.students
FOR UPDATE TO authenticated
USING (
  is_admin(auth.uid()) OR is_warden(auth.uid())
);

-- Also fix the rooms update policy so Wardens can manage room updates
DROP POLICY IF EXISTS "rooms_update" ON public.rooms;

CREATE POLICY "rooms_update" ON public.rooms
FOR UPDATE TO authenticated
USING (
  is_admin(auth.uid()) OR is_warden(auth.uid())
);

-- Grant EXECUTE on helper functions to authenticated users (if not already)
GRANT EXECUTE ON FUNCTION is_admin TO authenticated;
GRANT EXECUTE ON FUNCTION is_warden TO authenticated;
