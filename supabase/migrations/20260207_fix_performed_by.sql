-- Fix audit to track role name (Admin/Warden/Student) instead of just UUID
-- Adds performer_role column and updates trigger to capture role

-- 1. Add performer_role column to audit_ledger if not exists
ALTER TABLE public.audit_ledger 
ADD COLUMN IF NOT EXISTS performer_role TEXT;

-- 2. Create function to set current user context with role
CREATE OR REPLACE FUNCTION public.set_current_user_context(user_id UUID, user_role TEXT)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Store the user ID and role in session-level settings
    PERFORM set_config('app.current_user_id', COALESCE(user_id::text, ''), false);
    PERFORM set_config('app.current_user_role', COALESCE(user_role, ''), false);
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION public.set_current_user_context(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_current_user_context(UUID, TEXT) TO service_role;

-- 3. Create function to get current user role
CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    session_role TEXT;
    user_id UUID;
    db_role TEXT;
BEGIN
    -- First try to get from session variable (set by Edge Functions)
    session_role := current_setting('app.current_user_role', true);
    
    IF session_role IS NOT NULL AND session_role != '' THEN
        RETURN session_role;
    END IF;
    
    -- Fall back to looking up from user_roles table
    user_id := auth.uid();
    IF user_id IS NOT NULL THEN
        SELECT role INTO db_role 
        FROM public.user_roles 
        WHERE user_roles.user_id = get_current_user_role.user_id
        LIMIT 1;
        
        IF db_role IS NOT NULL THEN
            RETURN INITCAP(db_role); -- Capitalize: admin -> Admin
        END IF;
    END IF;
    
    RETURN 'System'; -- Default for automated operations
EXCEPTION
    WHEN OTHERS THEN
        RETURN 'System';
END;
$$;

-- 4. Update get_current_user_id to also check session
CREATE OR REPLACE FUNCTION public.get_current_user_id()
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    session_user_id TEXT;
BEGIN
    -- First try to get from session variable (set by Edge Functions)
    session_user_id := current_setting('app.current_user_id', true);
    
    IF session_user_id IS NOT NULL AND session_user_id != '' THEN
        RETURN session_user_id::UUID;
    END IF;
    
    -- Fall back to auth.uid() for direct frontend calls
    RETURN auth.uid();
EXCEPTION
    WHEN OTHERS THEN
        RETURN auth.uid();
END;
$$;

-- 5. Update the log_to_blockchain function to also log role
CREATE OR REPLACE FUNCTION public.log_to_blockchain()
RETURNS TRIGGER 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    current_user_id UUID;
    current_role TEXT;
    record_data JSONB;
    rec_id UUID;
BEGIN
    -- Get user ID and role
    current_user_id := public.get_current_user_id();
    current_role := public.get_current_user_role();

    -- Determine data and ID based on operation
    IF (TG_OP = 'DELETE') THEN
        record_data := row_to_json(OLD)::jsonb;
        rec_id := OLD.id;
    ELSE
        record_data := row_to_json(NEW)::jsonb;
        rec_id := NEW.id;
    END IF;

    -- Insert into Ledger with role
    INSERT INTO public.audit_ledger (
        performed_by,
        performer_role,
        action_type,
        table_name,
        record_id,
        data_payload
    ) VALUES (
        current_user_id,
        current_role,
        TG_OP,
        TG_TABLE_NAME,
        rec_id,
        record_data
    );

    RETURN NULL;
EXCEPTION
    WHEN OTHERS THEN
        RAISE WARNING 'Audit log error: %', SQLERRM;
        RETURN NULL;
END;
$$;
