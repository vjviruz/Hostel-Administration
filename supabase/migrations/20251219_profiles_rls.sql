-- RLS Policies for profiles table to allow admin management

-- Allow admins to upsert/update profiles
CREATE POLICY "Admins can manage all profiles" ON profiles
FOR ALL
TO authenticated
USING (is_admin(auth.uid()) OR id = auth.uid())
WITH CHECK (is_admin(auth.uid()) OR id = auth.uid());
