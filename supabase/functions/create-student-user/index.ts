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
    gender?: string;
    adminUserId?: string; // ID of admin performing the action for audit
    adminUserRole?: string; // Role of admin (Admin/Warden) for audit display
}

serve(async (req) => {
    if (req.method === "OPTIONS") {
        return new Response(null, { headers: corsHeaders });
    }

    try {
        const body = await req.json();
        const { email, password, fullName, phone, department, regNo, hostelId, roomId, gender, adminUserId, adminUserRole }: CreateUserRequest = body;

        console.log("Creating user for email:", email, "by admin:", adminUserId);


        // Validate required fields
        if (!email || !password || !fullName) {
            console.error("Missing required fields");
            return new Response(
                JSON.stringify({ error: "Missing required fields: email, password, fullName" }),
                {
                    status: 400,
                    headers: { ...corsHeaders, "Content-Type": "application/json" },
                }
            );
        }

        // Create Supabase admin client with service role key
        const supabaseUrl = Deno.env.get("SUPABASE_URL");
        const supabaseServiceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

        if (!supabaseUrl || !supabaseServiceRoleKey) {
            console.error("Missing Supabase environment variables");
            return new Response(
                JSON.stringify({ error: "Server configuration error - missing Supabase credentials" }),
                {
                    status: 500,
                    headers: { ...corsHeaders, "Content-Type": "application/json" },
                }
            );
        }

        const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
            auth: {
                autoRefreshToken: false,
                persistSession: false,
            },
        });

        // Set the current user context for audit tracking (ID and Role)
        if (adminUserId) {
            console.log("Setting audit user context:", adminUserId, "Role:", adminUserRole || 'Admin');
            const { error: contextError } = await supabaseAdmin.rpc('set_current_user_context', {
                user_id: adminUserId,
                user_role: adminUserRole || 'Admin'
            });
            if (contextError) {
                console.log("Could not set user context (audit will use defaults):", contextError.message);
            }
        }

        // Create user using admin API (won't affect current session)
        let userId: string | undefined;
        let authUserData: any;

        console.log("Attempting to create auth user...");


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
                gender: gender || "male",
            },
        });

        if (createError) {
            console.log("Create error:", createError.message, createError.status);

            // Check if user already exists
            if (createError.message.includes("already registered") || createError.status === 422) {
                console.log("User already exists, fetching details...");

                // Try to find existing user
                const { data: existingUsers, error: listError } = await supabaseAdmin.auth.admin.listUsers();

                if (listError) {
                    console.error("Error listing users:", listError);
                    return new Response(
                        JSON.stringify({ error: "User already exists and could not be retrieved" }),
                        {
                            status: 400,
                            headers: { ...corsHeaders, "Content-Type": "application/json" },
                        }
                    );
                }

                const existingUser = existingUsers.users.find(u => u.email === email);

                if (existingUser) {
                    userId = existingUser.id;
                    authUserData = existingUser;
                    console.log(`Found existing user: ${userId}`);
                } else {
                    console.error("User exists but not found in list");
                    return new Response(
                        JSON.stringify({ error: "User already registered with this email" }),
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
            console.log("User created successfully:", userId);
        }

        if (!userId) {
            return new Response(
                JSON.stringify({ error: "Failed to create user - no ID returned" }),
                {
                    status: 500,
                    headers: { ...corsHeaders, "Content-Type": "application/json" },
                }
            );
        }

        // Add student role to user_roles table
        console.log("Adding student role...");
        const { error: roleError } = await supabaseAdmin.from("user_roles").upsert(
            { user_id: userId, role: "student" },
            { onConflict: "user_id,role" }
        );

        if (roleError) {
            console.error("Error adding role:", roleError);
            // Continue anyway, role might be added via trigger
        }

        // Build student data
        const studentData: any = {
            user_id: userId,
            reg_no: regNo || "",
            full_name: fullName,
            email: email,
            phone: phone || "",
            department: department || "",
            gender: gender || "male",
        };

        // Only add hostel/room if provided
        if (hostelId) studentData.hostel_id = hostelId;
        if (roomId) studentData.room_id = roomId;

        console.log("Creating student record...");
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
        console.log("Creating profile record...");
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
        console.error("Unexpected error:", error);
        return new Response(
            JSON.stringify({
                error: error instanceof Error ? error.message : "Failed to create user",
                details: String(error)
            }),
            {
                status: 500,
                headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
        );
    }
});
