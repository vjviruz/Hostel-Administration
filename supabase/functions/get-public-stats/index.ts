
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
    if (req.method === "OPTIONS") {
        return new Response("ok", { headers: corsHeaders });
    }

    try {
        const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
        const supabaseServiceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

        const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey);

        // Fetch Room Stats
        const { count: roomCount } = await supabaseAdmin
            .from("rooms")
            .select("*", { count: "exact", head: true });

        const { data: rooms } = await supabaseAdmin
            .from("rooms")
            .select("occupied_count, capacity");

        let totalCapacity = 0;
        let totalOccupied = 0;

        rooms?.forEach((room) => {
            totalCapacity += room.capacity;
            totalOccupied += room.occupied_count;
        });

        const occupancyRate = totalCapacity > 0 ? Math.round((totalOccupied / totalCapacity) * 100) : 0;

        // Fetch Active Notices
        const { count: noticeCount } = await supabaseAdmin
            .from("announcements")
            .select("*", { count: "exact", head: true })
            .or("expires_at.is.null,expires_at.gt.now()");

        // Fetch Pending Leaves
        const { count: leaveCount } = await supabaseAdmin
            .from("leaves")
            .select("*", { count: "exact", head: true })
            .eq("status", "pending");

        return new Response(
            JSON.stringify({
                totalRooms: roomCount || 0,
                occupancy: occupancyRate,
                activeNotices: noticeCount || 0,
                leaveRequests: leaveCount || 0,
            }),
            {
                headers: { ...corsHeaders, "Content-Type": "application/json" },
                status: 200,
            }
        );
    } catch (error) {
        return new Response(JSON.stringify({ error: error.message }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 400,
        });
    }
});
