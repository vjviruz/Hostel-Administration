import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface CreateWardenRequest {
    email: string;
    password: string;
    fullName: string;
    phone: string;
    address: string;
    hostelId: string;
}

serve(async (req) => {
    if (req.method === "OPTIONS") {
        return new Response(null, { headers: corsHeaders });
    }

    try {
        const { email, password, fullName, phone, address, hostelId }: CreateWardenRequest = await req.json();

        // Validate required fields
        if (!email || !password || !fullName) {
            return new Response(
                JSON.stringify({ error: "Missing required fields: email, password, fullName" }),
                {
                    status: 400,
                    headers: { ...corsHeaders, "Content-Type": "application/json" },
                }
            );
        }

        // Create Supabase admin client with service role key
        const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
        const supabaseServiceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

        const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
            auth: {
                autoRefreshToken: false,
                persistSession: false,
            },
        });

        // Create user using admin API (won't affect current session)
        const { data: authData, error: createError } = await supabaseAdmin.auth.admin.createUser({
            email,
            password,
            email_confirm: true, // Auto-confirm email
            user_metadata: {
                full_name: fullName,
                phone: phone || "",
                address: address || "",
                department: "Warden",
            },
        });

        if (createError) {
            console.error("Error creating user:", createError);
            return new Response(
                JSON.stringify({ error: createError.message }),
                {
                    status: 400,
                    headers: { ...corsHeaders, "Content-Type": "application/json" },
                }
            );
        }

        const userId = authData.user?.id;
        if (!userId) {
            return new Response(
                JSON.stringify({ error: "Failed to create user" }),
                {
                    status: 500,
                    headers: { ...corsHeaders, "Content-Type": "application/json" },
                }
            );
        }

        // Add warden role
        const { error: roleError } = await supabaseAdmin.from("user_roles").insert({
            user_id: userId,
            role: "warden",
        });

        if (roleError) {
            console.error("Error adding role:", roleError);
            // Continue anyway, role can be added manually
        }

        // Update profile with hostel_id
        if (hostelId) {
            const { error: profileError } = await supabaseAdmin
                .from("profiles")
                .upsert({
                    id: userId,
                    email: email,
                    full_name: fullName,
                    phone: phone || "",
                    hostel_id: hostelId,
                    address: address || "",
                    department: "Warden",
                }, { onConflict: 'id' });

            if (profileError) {
                console.error("Error updating profile:", profileError);
            }
        }

        console.log(`Warden created successfully: ${email}, ID: ${userId}`);

        return new Response(
            JSON.stringify({
                success: true,
                user: authData.user,
                message: "Warden created successfully"
            }),
            {
                status: 200,
                headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
        );
    } catch (error) {
        console.error("Error:", error);
        return new Response(
            JSON.stringify({
                error: error instanceof Error ? error.message : "Failed to create warden"
            }),
            {
                status: 500,
                headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
        );
    }
});
