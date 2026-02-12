-- Fix for duplicate audit entries skipping block_index numbers
-- The issue: comprehensive_fix.sql created a create_audit_entry() function that references
-- the wrong table (audit_blockchain instead of audit_ledger), causing failed inserts
-- that still increment the sequence.

-- Drop the incorrect function if it exists
DROP FUNCTION IF EXISTS create_audit_entry() CASCADE;

-- Drop and recreate triggers on students table to ensure only one audit trigger exists
DROP TRIGGER IF EXISTS audit_students ON public.students;
DROP TRIGGER IF EXISTS audit_entry_students ON public.students;

-- Recreate the correct trigger using log_to_blockchain
CREATE TRIGGER audit_students
    AFTER INSERT OR UPDATE OR DELETE ON public.students
    FOR EACH ROW EXECUTE FUNCTION public.log_to_blockchain();

-- Reset the sequence for audit_ledger to start after current max
DO $$
DECLARE
    max_idx integer;
BEGIN
    SELECT COALESCE(MAX(block_index), 0) INTO max_idx FROM audit_ledger;
    EXECUTE format('ALTER SEQUENCE audit_ledger_block_index_seq RESTART WITH %s', max_idx + 1);
END $$;

-- Clean up any orphaned functions
DROP FUNCTION IF EXISTS set_block_hash() CASCADE;

-- Verify triggers on students table
SELECT trigger_name, event_manipulation, action_statement 
FROM information_schema.triggers 
WHERE event_object_table = 'students';
