import { createClient } from '@supabase/supabase-js';

const supabaseUrl = "https://ulkyotfxkmvejzquijzm.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVsa3lvdGZ4a212ZWp6cXVpanptIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NjA3NDUzNSwiZXhwIjoyMDgxNjUwNTM1fQ.-kKtb7AlGxlG8-Gum1wLbrw8VEm6ODejUfQgkwoqHAs";

console.log("Initializing Supabase client...");
const supabase = createClient(supabaseUrl, supabaseKey);

async function fixRequest() {
    try {
        console.log("Fetching pending requests...");
        const { data, error } = await supabase
            .from('hostel_transfer_requests')
            .select('id')
            .eq('status', 'pending')
            .eq('warden_status', 'pending');

        if (error) {
            console.error("Supabase Error:", error);
            return;
        }

        if (data.length === 0) {
            console.log("No pending requests found to update.");
            return;
        }

        const idToUpdate = data[0].id;
        console.log(`Updating request ${idToUpdate} to approved...`);

        const { error: updateError } = await supabase
            .from('hostel_transfer_requests')
            .update({ warden_status: 'approved' })
            .eq('id', idToUpdate);

        if (updateError) {
            console.error("Update Error:", updateError);
        } else {
            console.log("Successfully updated warden_status to 'approved'.");
        }

    } catch (err) {
        console.error("Unexpected Error:", err);
    }
}

fixRequest();
