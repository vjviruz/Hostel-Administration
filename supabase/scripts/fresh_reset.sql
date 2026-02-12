-- 🧹 DATABASE FRESH RESET SCRIPT (FIXED ORDER) 🧹
-- Target: Delete transactional/student data, Preserve Hostels/Rooms/Staff.

DO $$
DECLARE
    staff_ids UUID[];
BEGIN
    -- 1. Identify all Staff (Admins and Wardens)
    SELECT ARRAY_AGG(user_id) INTO staff_ids
    FROM public.user_roles
    WHERE role IN ('admin', 'warden');

    -- 2. Wipe Audit Ledger FIRST (removes FK references to users)
    TRUNCATE public.audit_ledger CONTINUE IDENTITY CASCADE;
    ALTER SEQUENCE IF EXISTS public.audit_ledger_block_index_seq RESTART WITH 1;

    -- 3. Clear Transactional & Student Data (Order matters for Foreign Keys)
    DELETE FROM public.visitors;
    DELETE FROM public.attendance;
    DELETE FROM public.leaves;
    DELETE FROM public.fees;
    DELETE FROM public.announcements;
    
    -- Check if transfer requests table exists and clear it
    IF EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'hostel_transfer_requests') THEN
        EXECUTE 'DELETE FROM public.hostel_transfer_requests';
    END IF;

    -- Clear Students (Link to Profile/Auth)
    DELETE FROM public.students;
    DELETE FROM public.student_applicants;

    -- 4. Clear Profiles & Roles (Except Staff)
    DELETE FROM public.user_roles WHERE NOT (user_id = ANY(staff_ids));
    DELETE FROM public.profiles WHERE NOT (id = ANY(staff_ids));

    -- 5. Clear Auth Users (Except Staff) - NOW SAFE after audit_ledger is cleared
    DELETE FROM auth.users WHERE NOT (id = ANY(staff_ids));

    RAISE NOTICE 'Database reset complete. Preserved % staff members.', array_length(staff_ids, 1);
END $$;
