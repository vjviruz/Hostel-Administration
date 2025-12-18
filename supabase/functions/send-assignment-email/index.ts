import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { SmtpClient } from "https://deno.land/x/smtp@v0.7.0/mod.ts";

const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface EmailRequest {
    to: string;
    studentName: string;
    hostelName: string;
    roomNumber: string;
    floor: number;
    password: string;
}

serve(async (req) => {
    if (req.method === "OPTIONS") {
        return new Response(null, { headers: corsHeaders });
    }

    try {
        const { to, studentName, hostelName, roomNumber, floor, password }: EmailRequest = await req.json();

        // Get SMTP credentials from environment variables
        const SMTP_HOST = Deno.env.get("SMTP_HOST") || "smtp.gmail.com";
        const SMTP_PORT = parseInt(Deno.env.get("SMTP_PORT") || "465");
        const SMTP_USER = Deno.env.get("SMTP_USER");
        const SMTP_PASS = Deno.env.get("SMTP_PASS");
        const SMTP_FROM = Deno.env.get("SMTP_FROM") || SMTP_USER;

        if (!SMTP_USER || !SMTP_PASS) {
            console.error("SMTP credentials not configured");
            return new Response(
                JSON.stringify({ error: "Email service not configured" }),
                {
                    status: 500,
                    headers: { ...corsHeaders, "Content-Type": "application/json" },
                }
            );
        }

        const client = new SmtpClient();

        await client.connectTLS({
            hostname: SMTP_HOST,
            port: SMTP_PORT,
            username: SMTP_USER,
            password: SMTP_PASS,
        });

        const loginUrl = Deno.env.get("APP_URL") || "https://your-hostel-app.com";

        const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #1e40af, #0891b2); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
    .content { background: #f9fafb; padding: 30px; border: 1px solid #e5e7eb; }
    .info-box { background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin: 20px 0; }
    .info-row { display: flex; padding: 10px 0; border-bottom: 1px solid #f3f4f6; }
    .info-label { font-weight: bold; width: 120px; color: #6b7280; }
    .info-value { color: #1f2937; }
    .credentials { background: #fef3c7; border: 1px solid #f59e0b; border-radius: 8px; padding: 20px; margin: 20px 0; }
    .btn { display: inline-block; background: #1e40af; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; margin-top: 20px; }
    .footer { text-align: center; color: #6b7280; font-size: 12px; padding: 20px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🏠 Hostel Room Assigned!</h1>
    </div>
    <div class="content">
      <p>Dear <strong>${studentName}</strong>,</p>
      <p>Congratulations! You have been assigned a room in our hostel. Here are your details:</p>
      
      <div class="info-box">
        <h3>🏢 Room Assignment Details</h3>
        <div class="info-row">
          <span class="info-label">Hostel:</span>
          <span class="info-value">${hostelName}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Room Number:</span>
          <span class="info-value">${roomNumber}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Floor:</span>
          <span class="info-value">${floor}</span>
        </div>
      </div>

      <div class="credentials">
        <h3>🔐 Your Login Credentials</h3>
        <div class="info-row">
          <span class="info-label">Username:</span>
          <span class="info-value">${to}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Password:</span>
          <span class="info-value"><strong>${password}</strong></span>
        </div>
        <p style="color: #92400e; font-size: 14px;">⚠️ Please change your password after first login.</p>
      </div>

      <center>
        <a href="${loginUrl}/auth" class="btn">Login to Dashboard</a>
      </center>
    </div>
    <div class="footer">
      <p>This is an automated message from the Hostel Management System.</p>
      <p>If you did not apply for hostel accommodation, please contact the administration.</p>
    </div>
  </div>
</body>
</html>
`;

        await client.send({
            from: SMTP_FROM!,
            to: to,
            subject: `🏠 Hostel Room Assigned - ${hostelName}, Room ${roomNumber}`,
            content: `Your hostel room has been assigned.\n\nHostel: ${hostelName}\nRoom: ${roomNumber}\nFloor: ${floor}\n\nLogin Credentials:\nUsername: ${to}\nPassword: ${password}\n\nPlease login at ${loginUrl}/auth`,
            html: htmlContent,
        });

        await client.close();

        console.log(`Email sent successfully to ${to}`);

        return new Response(
            JSON.stringify({ success: true, message: "Email sent successfully" }),
            {
                status: 200,
                headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
        );
    } catch (error) {
        console.error("Error sending email:", error);
        return new Response(
            JSON.stringify({ error: error instanceof Error ? error.message : "Failed to send email" }),
            {
                status: 500,
                headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
        );
    }
});
