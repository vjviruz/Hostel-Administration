-- Create table to track read announcements
CREATE TABLE IF NOT EXISTS announcement_reads (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  announcement_id uuid REFERENCES announcements(id) ON DELETE CASCADE,
  read_at timestamptz DEFAULT now(),
  UNIQUE(user_id, announcement_id)
);

-- Enable RLS
ALTER TABLE announcement_reads ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Users can insert their own read receipts" 
ON announcement_reads FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view their own read receipts" 
ON announcement_reads FOR SELECT 
USING (auth.uid() = user_id);

-- No update/delete needed typically, but if so:
CREATE POLICY "Users can update their own read receipts" 
ON announcement_reads FOR UPDATE 
USING (auth.uid() = user_id);
