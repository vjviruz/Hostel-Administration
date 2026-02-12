-- Comprehensive fix for student assignment issues
-- 1. Enable pgcrypto extension in extensions schema (Supabase style)
-- 2. Fix room occupancy counting

-- Enable pgcrypto extension (try both schemas)
CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA public;

-- Drop and recreate the audit function to handle missing pgcrypto gracefully
CREATE OR REPLACE FUNCTION create_audit_entry()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    prev_hash text;
    new_hash text;
    payload_string text;
    table_record jsonb;
BEGIN
    -- Get the previous block's hash
    SELECT block_hash INTO prev_hash 
    FROM audit_blockchain 
    ORDER BY block_number DESC LIMIT 1;
    
    IF prev_hash IS NULL THEN
        prev_hash := '0000000000000000000000000000000000000000000000000000000000000000';
    END IF;
    
    -- Prepare the record based on operation
    IF TG_OP = 'DELETE' THEN
        table_record := to_jsonb(OLD);
    ELSE
        table_record := to_jsonb(NEW);
    END IF;
    
    -- Create payload string
    payload_string := prev_hash || TG_TABLE_NAME || TG_OP || table_record::text || now()::text;
    
    -- Generate hash - use pgcrypto if available, otherwise simple hash
    BEGIN
        new_hash := encode(extensions.digest(payload_string::bytea, 'sha256'), 'hex');
    EXCEPTION WHEN undefined_function THEN
        BEGIN
            new_hash := encode(public.digest(payload_string::bytea, 'sha256'), 'hex');
        EXCEPTION WHEN undefined_function THEN
            -- Fallback: use md5 which is built-in
            new_hash := md5(payload_string);
        END;
    END;
    
    -- Insert audit record
    INSERT INTO audit_blockchain (
        table_name,
        record_id,
        action,
        old_data,
        new_data,
        previous_hash,
        block_hash,
        user_id
    ) VALUES (
        TG_TABLE_NAME,
        COALESCE(NEW.id, OLD.id),
        TG_OP,
        CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE to_jsonb(OLD) END,
        CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE to_jsonb(NEW) END,
        prev_hash,
        new_hash,
        auth.uid()
    );
    
    RETURN COALESCE(NEW, OLD);
EXCEPTION
    WHEN OTHERS THEN
        -- Log error but don't fail the main operation
        RAISE WARNING 'Audit trigger error: %', SQLERRM;
        RETURN COALESCE(NEW, OLD);
END;
$$;

-- Fix set_block_hash to also handle missing pgcrypto
CREATE OR REPLACE FUNCTION set_block_hash()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    payload_string text;
    new_hash text;
BEGIN
    -- Create payload from all relevant fields
    payload_string := COALESCE(NEW.previous_hash, '') || 
                     NEW.table_name || 
                     NEW.action || 
                     NEW.record_id::text ||
                     COALESCE(NEW.old_data::text, '') ||
                     COALESCE(NEW.new_data::text, '') ||
                     NEW.created_at::text;
    
    -- Generate hash
    BEGIN
        new_hash := encode(extensions.digest(payload_string::bytea, 'sha256'), 'hex');
    EXCEPTION WHEN undefined_function THEN
        BEGIN
            new_hash := encode(public.digest(payload_string::bytea, 'sha256'), 'hex');
        EXCEPTION WHEN undefined_function THEN
            -- Fallback to md5
            new_hash := md5(payload_string);
        END;
    END;
    
    NEW.block_hash := new_hash;
    RETURN NEW;
EXCEPTION
    WHEN OTHERS THEN
        -- If hashing fails, use md5 as fallback
        NEW.block_hash := md5(payload_string);
        RETURN NEW;
END;
$$;

-- Fix room occupancy trigger function
CREATE OR REPLACE FUNCTION public.update_room_occupancy()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    new_count integer;
    old_count integer;
BEGIN
    -- If room assignment is being added or changed
    IF (TG_OP = 'INSERT' AND NEW.room_id IS NOT NULL) OR 
       (TG_OP = 'UPDATE' AND OLD.room_id IS DISTINCT FROM NEW.room_id AND NEW.room_id IS NOT NULL) THEN
        
        -- Count students in the new room
        SELECT COUNT(*) INTO new_count FROM public.students WHERE room_id = NEW.room_id;
        
        UPDATE public.rooms
        SET occupied_count = new_count,
            status = CASE WHEN new_count >= capacity THEN 'occupied' ELSE 'available' END,
            updated_at = now()
        WHERE id = NEW.room_id;
        
        RAISE NOTICE 'Updated room % occupancy to %', NEW.room_id, new_count;
    END IF;

    -- If room assignment is being removed
    IF (TG_OP = 'DELETE' AND OLD.room_id IS NOT NULL) OR 
       (TG_OP = 'UPDATE' AND OLD.room_id IS NOT NULL AND NEW.room_id IS DISTINCT FROM OLD.room_id) THEN
        
        -- Count students in the old room
        SELECT COUNT(*) INTO old_count FROM public.students WHERE room_id = OLD.room_id;
        
        UPDATE public.rooms
        SET occupied_count = old_count,
            status = CASE WHEN old_count >= capacity THEN 'occupied' ELSE 'available' END,
            updated_at = now()
        WHERE id = OLD.room_id;
        
        RAISE NOTICE 'Updated old room % occupancy to %', OLD.room_id, old_count;
    END IF;

    RETURN COALESCE(NEW, OLD);
EXCEPTION
    WHEN OTHERS THEN
        RAISE WARNING 'Room occupancy trigger error: %', SQLERRM;
        RETURN COALESCE(NEW, OLD);
END;
$$;

-- Recalculate all room occupancy counts to fix current data
UPDATE rooms r
SET occupied_count = (
    SELECT COUNT(*) FROM students s WHERE s.room_id = r.id
),
status = CASE 
    WHEN (SELECT COUNT(*) FROM students s WHERE s.room_id = r.id) >= r.capacity THEN 'occupied'
    ELSE 'available'
END;

-- Also recalculate hostel occupancy if there's a hostel occupied_count column
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'hostels' AND column_name = 'occupied_count'
    ) THEN
        EXECUTE '
            UPDATE hostels h
            SET occupied_count = COALESCE((
                SELECT SUM(r.occupied_count) FROM rooms r WHERE r.hostel_id = h.id
            ), 0)
        ';
    END IF;
END $$;
