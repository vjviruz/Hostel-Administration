-- =====================================================
-- HOSTEL TRANSFER REQUESTS - MIGRATION
-- Allows students to request category/hostel changes
-- =====================================================

-- 1. Create the hostel_transfer_requests table
CREATE TABLE IF NOT EXISTS public.hostel_transfer_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID REFERENCES public.students(id) ON DELETE CASCADE NOT NULL,
    
    -- Current assignment (snapshot at request time)
    current_hostel_id UUID REFERENCES public.hostels(id),
    current_room_id UUID REFERENCES public.rooms(id),
    current_category TEXT,
    current_fee_amount DECIMAL(10, 2),
    
    -- Requested assignment
    requested_hostel_id UUID REFERENCES public.hostels(id),
    requested_category TEXT NOT NULL,
    requested_fee_amount DECIMAL(10, 2) NOT NULL,
    
    -- Request details
    reason TEXT NOT NULL,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    
    -- Fee adjustment (calculated by system for upgrades, entered by admin for downgrades)
    is_upgrade BOOLEAN DEFAULT false,
    fee_difference DECIMAL(10, 2) DEFAULT 0, -- Positive for upgrade, negative for downgrade
    refund_amount DECIMAL(10, 2) DEFAULT 0,  -- Admin-entered for downgrades
    
    -- Admin handling
    reviewed_by UUID REFERENCES auth.users(id),
    reviewed_at TIMESTAMPTZ,
    admin_notes TEXT,
    assigned_room_id UUID REFERENCES public.rooms(id), -- New room assigned on approval
    
    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- 2. Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_transfer_requests_student ON hostel_transfer_requests(student_id);
CREATE INDEX IF NOT EXISTS idx_transfer_requests_status ON hostel_transfer_requests(status);
CREATE INDEX IF NOT EXISTS idx_transfer_requests_created ON hostel_transfer_requests(created_at DESC);

-- 3. Enable RLS
ALTER TABLE public.hostel_transfer_requests ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies (similar to leaves table)
-- Students can view their own requests
CREATE POLICY "transfer_requests_select" 
ON hostel_transfer_requests FOR SELECT 
TO authenticated 
USING (true);

-- Students can insert their own requests
CREATE POLICY "transfer_requests_insert" 
ON hostel_transfer_requests FOR INSERT 
TO authenticated 
WITH CHECK (
    student_id IN (SELECT id FROM students WHERE user_id = auth.uid())
);

-- Only admins can update (approve/reject)
CREATE POLICY "transfer_requests_update" 
ON hostel_transfer_requests FOR UPDATE 
TO authenticated 
USING (is_admin(auth.uid()));

-- Only admins can delete
CREATE POLICY "transfer_requests_delete" 
ON hostel_transfer_requests FOR DELETE 
TO authenticated 
USING (is_admin(auth.uid()));

-- 5. Add blockchain audit trigger for transfer requests
DROP TRIGGER IF EXISTS audit_hostel_transfer_requests ON public.hostel_transfer_requests;
CREATE TRIGGER audit_hostel_transfer_requests
AFTER INSERT OR UPDATE OR DELETE ON public.hostel_transfer_requests
FOR EACH ROW EXECUTE FUNCTION public.log_to_blockchain();

-- 6. Helper function to calculate fee difference
CREATE OR REPLACE FUNCTION calculate_transfer_fee(
    old_category TEXT,
    new_category TEXT,
    has_paid BOOLEAN
)
RETURNS TABLE(
    is_upgrade BOOLEAN,
    fee_difference DECIMAL,
    amount_to_pay DECIMAL
)
LANGUAGE plpgsql
AS $$
DECLARE
    old_fee DECIMAL;
    new_fee DECIMAL;
BEGIN
    -- Fee structure (matches StudentApplicants.tsx getFeeAmount)
    old_fee := CASE old_category
        WHEN 'general' THEN 45000
        WHEN 'delux' THEN 75000
        WHEN 'international' THEN 125000
        ELSE 45000
    END;
    
    new_fee := CASE new_category
        WHEN 'general' THEN 45000
        WHEN 'delux' THEN 75000
        WHEN 'international' THEN 125000
        ELSE 45000
    END;
    
    is_upgrade := new_fee > old_fee;
    fee_difference := new_fee - old_fee;
    
    -- Calculate amount to pay
    IF is_upgrade THEN
        IF has_paid THEN
            amount_to_pay := new_fee - old_fee; -- Pay difference only
        ELSE
            amount_to_pay := new_fee; -- Pay full new amount
        END IF;
    ELSE
        amount_to_pay := 0; -- Downgrade: admin handles refund manually
    END IF;
    
    RETURN NEXT;
END;
$$;
