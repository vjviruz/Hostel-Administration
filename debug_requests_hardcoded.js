import { createClient } from '@supabase/supabase-js';

const supabaseUrl = "https://ulkyotfxkmvejzquijzm.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVsa3lvdGZ4a212ZWp6cXVpanptIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NjA3NDUzNSwiZXhwIjoyMDgxNjUwNTM1fQ.-kKtb7AlGxlG8-Gum1wLbrw8VEm6ODejUfQgkwoqHAs";

console.log("Initializing Supabase client...");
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
            console.log(JSON.stringify({
                id: r.id,
                student_id: r.student_id,
                status: r.status,
                warden_status: r.warden_status
            }));
        });
    } catch (err) {
        console.error("Unexpected Error:", err);
    }
}

debugRequests();
