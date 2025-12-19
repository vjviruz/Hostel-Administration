import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface CreateUserRequest {
    email: string;
    password: string;
    fullName: string;
    phone: string;
    department: string;
    regNo: string;
    hostelId?: string;
    roomId?: string;
}

serve(async (req) => {
    if (req.method === "OPTIONS") {
        return new Response(null, { headers: corsHeaders });
    }

    try {
        const { email, password, fullName, phone, department, regNo, hostelId, roomId }: CreateUserRequest = await req.json();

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
        let userId: string | undefined;
        let authUserData: any;

        const { data: authData, error: createError } = await supabaseAdmin.auth.admin.createUser({
            email,
            password,
            email_confirm: true, // Auto-confirm email
            user_metadata: {
                full_name: fullName,
                phone: phone || "",
                department: department || "",
                role: "student",
                reg_no: regNo || "",
                hostel_id: hostelId || null,
                room_id: roomId || null,
            },
        });

        if (createError) {
            // Check if user already exists
            if (createError.message.includes("already registered") || createError.status === 422) {
                console.log("User already exists, fetching details...");
                const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
                const existingUser = existingUsers.users.find(u => u.email === email);

                if (existingUser) {
                    userId = existingUser.id;
                    authUserData = existingUser;
                    console.log(`Found existing user: ${userId}`);
                } else {
                    console.error("Error creating user:", createError);
                    return new Response(
                        JSON.stringify({ error: createError.message }),
                        {
                            status: 400,
                            headers: { ...corsHeaders, "Content-Type": "application/json" },
                        }
                    );
                }
            } else {
                console.error("Error creating user:", createError);
                return new Response(
                    JSON.stringify({ error: createError.message }),
                    {
                        status: 400,
                        headers: { ...corsHeaders, "Content-Type": "application/json" },
                    }
                );
            }
        } else {
            userId = authData.user?.id;
            authUserData = authData.user;
        }

        if (!userId) {
            return new Response(
                JSON.stringify({ error: "Failed to create user" }),
                {
                    status: 500,
                    headers: { ...corsHeaders, "Content-Type": "application/json" },
                }
            );
        }

        // Add student role to user_roles table
        const { error: roleError } = await supabaseAdmin.from("user_roles").insert({
            user_id: userId,
            role: "student",
        });

        if (roleError) {
            console.error("Error adding role:", roleError);
            // Continue anyway, role will be added via trigger if exists
        }

        // Create/upsert student record in students table
        const studentData: any = {
            user_id: userId,
            reg_no: regNo || "",
            full_name: fullName,
            email: email,
            phone: phone || "",
            department: department || "",
        };

        // Only add hostel/room if provided
        if (hostelId) studentData.hostel_id = hostelId;
        if (roomId) studentData.room_id = roomId;

        const { error: studentError } = await supabaseAdmin.from("students").upsert(studentData, {
            onConflict: "user_id",
        });

        if (studentError) {
            console.error("Error creating student record:", studentError);
            // Try insert instead of upsert
            const { error: insertError } = await supabaseAdmin.from("students").insert(studentData);

            if (insertError) {
                console.error("Error inserting student record:", insertError);
            }
        }

        // Also create/update profile record
        const { error: profileError } = await supabaseAdmin.from("profiles").upsert({
            id: userId,
            email: email,
            full_name: fullName,
            phone: phone || "",
            department: department || "",
            hostel_id: hostelId || null,
        }, {
            onConflict: "id",
        });

        if (profileError) {
            console.error("Error updating profile:", profileError);
        }

        console.log(`User created successfully: ${email}, ID: ${userId}`);

        return new Response(
            JSON.stringify({
                success: true,
                user: authUserData,
                message: "User created successfully"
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
                error: error instanceof Error ? error.message : "Failed to create user"
            }),
            {
                status: 500,
                headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
        );
    }
});
