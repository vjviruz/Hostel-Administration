-- Add hostel category column to hostels table
-- Categories: general, deluxe, international

-- Add category column with default 'general'
ALTER TABLE public.hostels 
ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'general';

-- Add constraint for valid categories
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'valid_hostel_category'
    ) THEN
        ALTER TABLE public.hostels 
        ADD CONSTRAINT valid_hostel_category 
        CHECK (category IN ('general', 'deluxe', 'international'));
    END IF;
END $$;

-- Create index for category-based queries
CREATE INDEX IF NOT EXISTS idx_hostels_category ON public.hostels(category);

-- Comment for documentation
COMMENT ON COLUMN public.hostels.category IS 'Hostel category: general, deluxe, or international. Used for filtering during student assignment.';
