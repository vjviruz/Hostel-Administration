import { serve } from "https://deno.land/std@0.177.0/http/server.ts";

const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface EmailRequest {
    to: string;
    wardenName: string;
    hostelName: string;
    password: string;
}

serve(async (req) => {
    if (req.method === "OPTIONS") {
        return new Response(null, { headers: corsHeaders });
    }

    try {
        const { to, wardenName, hostelName, password }: EmailRequest = await req.json();

        const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
        const APP_URL = Deno.env.get("APP_URL") || "http://localhost:8080";

        if (!RESEND_API_KEY) {
            console.error("RESEND_API_KEY not configured");
            return new Response(
                JSON.stringify({ error: "Email service not configured. Add RESEND_API_KEY secret." }),
                { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
        }

        const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; background: #f5f5f5; padding: 20px; margin: 0;">
  <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 10px; overflow: hidden; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
    
    <div style="background: linear-gradient(135deg, #4f46e5, #7c3aed); color: white; padding: 30px; text-align: center;">
      <h1 style="margin: 0; font-size: 28px;">🛡️ Welcome, Warden!</h1>
      <p style="margin: 10px 0 0 0; opacity: 0.9;">Your account has been created successfully</p>
    </div>
    
    <div style="padding: 30px;">
      <p style="font-size: 16px;">Dear <strong>${wardenName}</strong>,</p>
      <p>Congratulations! You have been appointed as a <strong>Hostel Warden</strong>. Below are your assignment details and login credentials.</p>
      
      <div style="background: #f0f9ff; border: 1px solid #0ea5e9; border-radius: 8px; padding: 20px; margin: 20px 0;">
        <h3 style="margin: 0 0 15px 0; color: #0369a1; font-size: 18px;">🏢 Your Assignment</h3>
        <table style="width: 100%;">
          <tr>
            <td style="padding: 8px 0; color: #6b7280; width: 100px;">Role:</td>
            <td style="padding: 8px 0; font-weight: bold;">Hostel Warden</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #6b7280;">Hostel:</td>
            <td style="padding: 8px 0; font-weight: bold; color: #0369a1;">${hostelName}</td>
          </tr>
        </table>
      </div>

      <div style="background: #fef3c7; border: 2px solid #f59e0b; border-radius: 8px; padding: 20px; margin: 20px 0;">
        <h3 style="margin: 0 0 15px 0; color: #b45309; font-size: 18px;">🔐 Login Credentials</h3>
        <table style="width: 100%;">
          <tr>
            <td style="padding: 8px 0; color: #6b7280; width: 100px;">Email:</td>
            <td style="padding: 8px 0; font-weight: bold;">${to}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #6b7280;">Password:</td>
            <td style="padding: 8px 0;">
              <span style="background: #b45309; color: white; padding: 8px 16px; border-radius: 5px; font-family: monospace; font-size: 16px; display: inline-block;">${password}</span>
            </td>
          </tr>
        </table>
        <p style="color: #92400e; font-size: 13px; margin: 15px 0 0 0;">
          ⚠️ Please change your password after your first login for security.
        </p>
      </div>

      <div style="text-align: center; margin: 30px 0;">
        <a href="${APP_URL}/auth" style="display: inline-block; background: linear-gradient(135deg, #4f46e5, #7c3aed); color: white; padding: 15px 40px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px;">
          🚀 Login to Dashboard
        </a>
      </div>
    </div>
    
    <div style="background: #f9fafb; padding: 20px; text-align: center; color: #6b7280; font-size: 12px; border-top: 1px solid #e5e7eb;">
      <p style="margin: 0;">This is an automated message from the <strong>Hostel Management System</strong>.</p>
      <p style="margin: 5px 0 0 0;">If you did not expect this email, please contact the administration.</p>
    </div>
  </div>
</body>
</html>`;

        // Send email using Resend API
        const response = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${RESEND_API_KEY}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                from: "Hostel Management <onboarding@resend.dev>",
                to: [to],
                subject: `🛡️ Warden Account Created - ${hostelName}`,
                html: htmlContent,
            }),
        });

        const result = await response.json();

        if (!response.ok) {
            console.error("Resend API error:", result);
            return new Response(
                JSON.stringify({ error: result.message || "Failed to send email" }),
                { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
        }

        console.log(`Warden email sent successfully to ${to}`, result);

        return new Response(
            JSON.stringify({ success: true, message: "Email sent successfully", id: result.id }),
            { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
    } catch (error) {
        console.error("Error sending email:", error);
        return new Response(
            JSON.stringify({ error: error instanceof Error ? error.message : "Failed to send email" }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
    }
});
