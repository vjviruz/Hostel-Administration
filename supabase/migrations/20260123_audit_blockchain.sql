-- =====================================================
-- BLOCKCHAIN AUDIT LOGS - MIGRATION
-- =====================================================

-- 1. Enable Cryptographic Extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. Create the Audit Ledger Table (The Blockchain)
CREATE TABLE IF NOT EXISTS public.audit_ledger (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    block_index BIGSERIAL NOT NULL, -- Auto-incrementing height
    timestamp TIMESTAMPTZ DEFAULT now() NOT NULL,
    performed_by UUID REFERENCES auth.users(id), -- Nullable for system actions
    action_type TEXT NOT NULL, -- INSERT, UPDATE, DELETE
    table_name TEXT NOT NULL,
    record_id UUID NOT NULL,
    data_payload JSONB NOT NULL, -- The data being tracked
    prev_hash TEXT, -- Link to previous block
    block_hash TEXT, -- Current block's cryptographic signature
    
    -- Constraint: Ensure strict ordering
    UNIQUE (block_index)
);

-- Enable RLS on Ledger (Admins only)
ALTER TABLE public.audit_ledger ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view audit logs"
ON public.audit_ledger FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

-- 3. Function to Calculate Hash (The "Miner")
CREATE OR REPLACE FUNCTION public.calculate_block_hash()
RETURNS TRIGGER 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    last_hash TEXT;
    payload_string TEXT;
    new_hash TEXT;
BEGIN
    -- Get the hash of the most recent block (Order by index DESC)
    SELECT block_hash INTO last_hash 
    FROM public.audit_ledger 
    ORDER BY block_index DESC 
    LIMIT 1;

    -- If Genesis block (first ever), use a genesis string
    IF last_hash IS NULL THEN
        last_hash := 'GENESIS_BLOCK_HASH_00000000000000000000000000000000';
    END IF;

    -- Assign Previous Hash to the new row
    NEW.prev_hash := last_hash;

    -- Construct the payload string for hashing
    -- We combine: Index (if available, else 0 for calculation) + PrevHash + Table + Action + Data + Timestamp
    -- Note: NEW.block_index isn't set yet for INSERT, so we rely on the sequence or post-calc. 
    -- Simplification: We hash content + prev_hash. The index ensures order.
    
    payload_string := last_hash || NEW.table_name || NEW.action_type || NEW.data_payload::text || NEW.timestamp::text;
    
    -- Calculate SHA256
    new_hash := encode(digest(payload_string, 'sha256'), 'hex');
    
    NEW.block_hash := new_hash;
    
    RETURN NEW;
END;
$$;

-- Trigger to calculate hash BEFORE insertion into ledger
CREATE TRIGGER set_block_hash
BEFORE INSERT ON public.audit_ledger
FOR EACH ROW
EXECUTE FUNCTION public.calculate_block_hash();


-- 4. Main Logging Trigger (Attaches to tables like Fees, Students)
CREATE OR REPLACE FUNCTION public.log_to_blockchain()
RETURNS TRIGGER 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    current_user_id UUID;
    record_data JSONB;
    rec_id UUID;
BEGIN
    -- Attempt to get user ID (might be null for system/edge functions)
    -- We try to get it from auth.uid()
    BEGIN
        current_user_id := auth.uid();
    EXCEPTION WHEN OTHERS THEN
        current_user_id := NULL;
    END;

    -- Determine data and ID based on operation
    IF (TG_OP = 'DELETE') THEN
        record_data := row_to_json(OLD)::jsonb;
        rec_id := OLD.id;
    ELSE
        record_data := row_to_json(NEW)::jsonb;
        rec_id := NEW.id;
    END IF;

    -- Insert into Ledger
    INSERT INTO public.audit_ledger (
        performed_by,
        action_type,
        table_name,
        record_id,
        data_payload
    ) VALUES (
        current_user_id,
        TG_OP,
        TG_TABLE_NAME,
        rec_id,
        record_data
    );

    RETURN NULL; -- Result is ignored for AFTER triggers
END;
$$;

-- 5. Attach Triggers to Critical Tables
-- We use 'IF NOT EXISTS' logic by dropping first to ensure clean state during development

-- FEE TABLE
DROP TRIGGER IF EXISTS audit_fees ON public.fees;
CREATE TRIGGER audit_fees
AFTER INSERT OR UPDATE OR DELETE ON public.fees
FOR EACH ROW EXECUTE FUNCTION public.log_to_blockchain();

-- STUDENTS TABLE
DROP TRIGGER IF EXISTS audit_students ON public.students;
CREATE TRIGGER audit_students
AFTER INSERT OR UPDATE OR DELETE ON public.students
FOR EACH ROW EXECUTE FUNCTION public.log_to_blockchain();

-- ROOMS TABLE
DROP TRIGGER IF EXISTS audit_rooms ON public.rooms;
CREATE TRIGGER audit_rooms
AFTER INSERT OR UPDATE OR DELETE ON public.rooms
FOR EACH ROW EXECUTE FUNCTION public.log_to_blockchain();

-- LEAVES TABLE
DROP TRIGGER IF EXISTS audit_leaves ON public.leaves;
CREATE TRIGGER audit_leaves
AFTER INSERT OR UPDATE OR DELETE ON public.leaves
FOR EACH ROW EXECUTE FUNCTION public.log_to_blockchain();

-- VISITORS TABLE
DROP TRIGGER IF EXISTS audit_visitors ON public.visitors;
CREATE TRIGGER audit_visitors
AFTER INSERT OR UPDATE OR DELETE ON public.visitors
FOR EACH ROW EXECUTE FUNCTION public.log_to_blockchain();
