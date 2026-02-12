import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

console.log("Script starting...");

// Load env vars
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
// Use Service Role Key to bypass RLS and see all data
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error("Missing Supabase credentials");
    process.exit(1);
}

console.log("Credentials found. Initializing Supabase client...");
const supabase = createClient(supabaseUrl, supabaseKey);

async function debugRequests() {
    try {
        console.log("Fetching transfer requests...");
        const { data, error } = await supabase
            .from('hostel_transfer_requests')
            .select('*');

        if (error) {
            console.error("Supabase Error:", error);
            return;
        }

        console.log(`Found ${data.length} requests.`);
        data.forEach(r => {
            console.log(`ID: ${r.id}`);
            console.log(`  Student ID: ${r.student_id}`);
            console.log(`  Status: '${r.status}'`);
            console.log(`  Warden Status: '${r.warden_status}'`);
            console.log(`  Created At: ${r.created_at}`);
            console.log("---------------------------------------------------");
        });
    } catch (err) {
        console.error("Unexpected Error:", err);
    }
}

debugRequests().catch(console.error);
