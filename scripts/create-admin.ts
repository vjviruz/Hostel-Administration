import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";

dotenv.config();

// Configuration
const NEW_ADMIN_EMAIL = "vijaybabu8553@gmail.com";
const NEW_ADMIN_PASSWORD = "SecureAdmin@200";
const NEW_ADMIN_NAME = "System Admin";

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

// 1. JWT Decoder to check key type
function parseJwt(token: string) {
    try {
        return JSON.parse(atob(token.split('.')[1]));
    } catch (e) {
        return null;
    }
}

async function debugAndCreate() {
    console.log("🔍 Debugging Configuration...");

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
        console.error("❌ Missing environment variables.");
        return;
    }

    // Decode Key
    const claims = parseJwt(SUPABASE_SERVICE_ROLE_KEY);
    console.log("🔑 Key Role Check:", claims?.role);

    if (claims?.role !== 'service_role') {
        console.error("❌ CRITICAL ERROR: The key provided in SUPABASE_SERVICE_ROLE_KEY is NOT a service role key.");
        console.error(`   Current Key Role: '${claims?.role || 'unknown'}'`);
        console.error("   You likely pasted the 'anon' / 'public' key.");
        console.error("   Please go to Supabase Dashboard > Project Settings > API and copy the 'service_role' secret.");
        process.exit(1);
    } else {
        console.log("✅ Service Role Key detected. Proceeding...");
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
        auth: {
            autoRefreshToken: false,
            persistSession: false
        }
    });

    try {
        console.log(`\n👤 Creating Admin User: ${NEW_ADMIN_EMAIL}...`);

        // Try createUser
        const { data, error } = await supabase.auth.admin.createUser({
            email: NEW_ADMIN_EMAIL,
            password: NEW_ADMIN_PASSWORD,
            email_confirm: true,
            user_metadata: {
                full_name: NEW_ADMIN_NAME,
                role: 'admin'
            }
        });

        if (error) {
            console.error("❌ createUser failed:", error.message);
            console.log("\n⚠️  Suggestion: If 'User not allowed' persists, the project might have strict email domains or IP bans.");
            console.log("   Try creating the user manually in the Supabase Dashboard -> Authentication -> Users.");
        } else {
            console.log(`✅ User created! ID: ${data.user.id}`);

            // Assign Role
            console.log("   Assigning 'admin' role in database...");
            const { error: roleError } = await supabase
                .from('user_roles')
                .upsert({ user_id: data.user.id, role: 'admin' });

            if (roleError) console.error("   ❌ Role assignment failed:", roleError.message);
            else console.log("   ✅ 'admin' role assigned successfully.");
        }

    } catch (e: any) {
        console.error("❌ Unexpected error:", e.message);
    }
}

debugAndCreate();
