-- Fix audit trigger to handle Edge Function operations where auth.uid() is NULL
-- Uses a current_setting to allow passing the admin user ID from Edge Functions

-- Update the log_to_blockchain function to check for a custom setting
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
    -- Attempt to get user ID from multiple sources
    -- 1. First try auth.uid() (works for normal authenticated requests)
    BEGIN
        current_user_id := auth.uid();
    EXCEPTION WHEN OTHERS THEN
        current_user_id := NULL;
    END;
    
    -- 2. If NULL, try to get from a custom session variable (set by Edge Functions)
    IF current_user_id IS NULL THEN
        BEGIN
            current_user_id := current_setting('app.current_user_id', true)::UUID;
        EXCEPTION WHEN OTHERS THEN
            current_user_id := NULL;
        END;
    END IF;
    
    -- 3. If still NULL and we have a 'created_by' field in the record, use that
    IF current_user_id IS NULL THEN
        IF TG_OP = 'DELETE' THEN
            record_data := row_to_json(OLD)::jsonb;
            rec_id := OLD.id;
            current_user_id := (record_data->>'created_by')::UUID;
        ELSE
            record_data := row_to_json(NEW)::jsonb;
            rec_id := NEW.id;
            -- Try to get from created_by or updated_by field
            current_user_id := COALESCE(
                (record_data->>'created_by')::UUID,
                (record_data->>'updated_by')::UUID
            );
        END IF;
    ELSE
        -- Determine data and ID based on operation
        IF (TG_OP = 'DELETE') THEN
            record_data := row_to_json(OLD)::jsonb;
            rec_id := OLD.id;
        ELSE
            record_data := row_to_json(NEW)::jsonb;
            rec_id := NEW.id;
        END IF;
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
EXCEPTION
    WHEN OTHERS THEN
        -- Log error but don't fail the main operation
        RAISE WARNING 'Audit log error: %', SQLERRM;
        RETURN NULL;
END;
$$;
