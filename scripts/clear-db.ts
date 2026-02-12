import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";

dotenv.config();

// Configuration
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'vijaymagi1234@gmail.com';
const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    console.error("Error: Missing environment variables.");
    console.error("Please ensure VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set in your .env file.");
    console.error("Note: You need the SERVICE_ROLE_KEY (not the anon key) to delete users.");
    process.exit(1);
}

// Initialize Supabase Admin Client
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
        autoRefreshToken: false,
        persistSession: false
    }
});

async function clearDatabase() {
    console.log("⚠️  Starting Database Cleanup...");
    console.log(`🛡️  Preserving Admin: ${ADMIN_EMAIL}`);

    try {
        // 1. Get Admin User ID
        const { data: { users }, error: userError } = await supabase.auth.admin.listUsers();

        if (userError) throw userError;

        const adminUser = users.find(u => u.email === ADMIN_EMAIL);

        if (!adminUser) {
            console.error(`❌ Admin user with email ${ADMIN_EMAIL} not found! Aborting to prevent accidental data loss.`);
            return;
        }

        const adminId = adminUser.id;
        console.log(`✅ Found Admin ID: ${adminId}`);

        // 2. Delete data from tables (Order matters due to foreign keys)
        // Child tables first
        const tablesToDelete = [
            'visitors',
            'attendance',
            'leaves',
            'fees',
            'students',
            'student_applicants',
            'rooms',
            'hostels',
            'announcements',
            // 'profiles', // handled by user deletion usually, but we can try
            // 'user_roles' // handled by user deletion usually
        ];

        for (const table of tablesToDelete) {
            console.log(`Cleaning table: ${table}...`);
            const { error } = await supabase
                .from(table)
                .delete()
                .neq('id', '00000000-0000-0000-0000-000000000000'); // Hack to delete all rows. `.delete()` requires a filter.

            if (error) {
                console.error(`Error cleaning ${table}:`, error.message);
                // Continue anyway?
            }
        }

        // 3. Delete non-admin users
        console.log("Cleaning auth.users (this will cascade to profiles and user_roles)...");
        const nonAdminUsers = users.filter(u => u.id !== adminId);

        for (const user of nonAdminUsers) {
            const { error } = await supabase.auth.admin.deleteUser(user.id);
            if (error) {
                console.error(`Failed to delete user ${user.email}:`, error.message);
            } else {
                console.log(`Deleted user: ${user.email}`);
            }
        }

        // 4. Double check profiles/roles for any orphans (optional, if cascade didn't work)
        console.log("Cleaning Orphaned Profiles/Roles...");
        await supabase.from('profiles').delete().neq('id', adminId);
        await supabase.from('user_roles').delete().neq('user_id', adminId);

        console.log("🎉 Database cleanup complete!");

    } catch (error: any) {
        console.error("❌ Fatal Error:", error.message);
    }
}

// Run the script
clearDatabase();
