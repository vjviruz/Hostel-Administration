import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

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

// Base64 encode helper
function base64Encode(str: string): string {
  return btoa(unescape(encodeURIComponent(str)));
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { to, wardenName, hostelName, password }: EmailRequest = await req.json();

    // Validate required fields
    if (!to || !wardenName || !hostelName || !password) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Get SMTP credentials from environment variables
    const SMTP_USER = Deno.env.get("SMTP_USER");
    const SMTP_PASS = Deno.env.get("SMTP_PASS");
    const SMTP_FROM = Deno.env.get("SMTP_FROM") || SMTP_USER;
    const APP_URL = Deno.env.get("APP_URL") || "http://localhost:8080";

    if (!SMTP_USER || !SMTP_PASS) {
      console.error("SMTP credentials not configured");
      return new Response(
        JSON.stringify({ error: "Email service not configured. Please set SMTP_USER and SMTP_PASS secrets." }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background: #f5f5f5; }
    .container { max-width: 600px; margin: 0 auto; background: white; border-radius: 10px; overflow: hidden; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
    .header { background: linear-gradient(135deg, #4f46e5, #7c3aed); color: white; padding: 30px; text-align: center; }
    .content { padding: 30px; }
    .assignment-box { background: #f0f9ff; border: 1px solid #0ea5e9; border-radius: 8px; padding: 20px; margin: 20px 0; }
    .credentials-box { background: #fef3c7; border: 2px solid #f59e0b; border-radius: 8px; padding: 20px; margin: 20px 0; }
    .info-row { padding: 8px 0; }
    .info-label { color: #6b7280; width: 100px; display: inline-block; }
    .info-value { font-weight: bold; }
    .btn { display: inline-block; background: linear-gradient(135deg, #4f46e5, #7c3aed); color: white; padding: 15px 40px; text-decoration: none; border-radius: 8px; font-weight: bold; }
    .footer { background: #f9fafb; padding: 20px; text-align: center; color: #6b7280; font-size: 12px; border-top: 1px solid #e5e7eb; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🛡️ Welcome, Warden!</h1>
      <p>Your account has been created successfully</p>
    </div>
    
    <div class="content">
      <p>Dear <strong>${wardenName}</strong>,</p>
      <p>Congratulations! You have been appointed as a <strong>Hostel Warden</strong>. Below are your assignment details and login credentials.</p>
      
      <div class="assignment-box">
        <h3 style="color: #0369a1; margin-top: 0;">🏢 Your Assignment</h3>
        <div class="info-row">
          <span class="info-label">Role:</span>
          <span class="info-value">Hostel Warden</span>
        </div>
        <div class="info-row">
          <span class="info-label">Hostel:</span>
          <span class="info-value" style="color: #0369a1;">${hostelName}</span>
        </div>
      </div>

      <div class="credentials-box">
        <h3 style="color: #b45309; margin-top: 0;">🔐 Login Credentials</h3>
        <div class="info-row">
          <span class="info-label">Email:</span>
          <span class="info-value">${to}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Password:</span>
          <span style="background: #b45309; color: white; padding: 8px 16px; border-radius: 5px; font-family: monospace; font-size: 16px;">${password}</span>
        </div>
        <p style="color: #92400e; font-size: 13px; margin-bottom: 0;">
          ⚠️ Please change your password after your first login for security.
        </p>
      </div>

      <div style="text-align: center; margin: 30px 0;">
        <a href="${APP_URL}/auth" class="btn">🚀 Login to Dashboard</a>
      </div>
    </div>
    
    <div class="footer">
      <p>This is an automated message from the <strong>Hostel Management System</strong>.</p>
      <p>If you did not expect this email, please contact the administration.</p>
    </div>
  </div>
</body>
</html>`;

    const textContent = `Dear ${wardenName},

Congratulations! You have been appointed as a Hostel Warden.

Your Assignment:
- Role: Hostel Warden
- Hostel: ${hostelName}

Login Credentials:
- Email: ${to}
- Password: ${password}

Please login at ${APP_URL}/auth

⚠️ Please change your password after your first login for security.

This is an automated message from the Hostel Management System.`;

    // Create email content with proper MIME format
    const boundary = "----=_Part_" + Math.random().toString(36).substring(2);
    const emailContent = [
      `From: Hostel Management <${SMTP_FROM}>`,
      `To: ${to}`,
      `Subject: =?UTF-8?B?${base64Encode(`🛡️ Warden Account Created - ${hostelName}`)}?=`,
      `MIME-Version: 1.0`,
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
      ``,
      `--${boundary}`,
      `Content-Type: text/plain; charset=UTF-8`,
      `Content-Transfer-Encoding: 7bit`,
      ``,
      textContent,
      ``,
      `--${boundary}`,
      `Content-Type: text/html; charset=UTF-8`,
      `Content-Transfer-Encoding: 7bit`,
      ``,
      htmlContent,
      ``,
      `--${boundary}--`,
    ].join("\r\n");

    try {
      // Connect to Gmail SMTP with TLS
      const conn = await Deno.connectTls({
        hostname: "smtp.gmail.com",
        port: 465,
      });

      const encoder = new TextEncoder();
      const decoder = new TextDecoder();

      // Helper function to send command and read response
      async function sendCommand(cmd: string): Promise<string> {
        await conn.write(encoder.encode(cmd + "\r\n"));
        const buf = new Uint8Array(1024);
        const n = await conn.read(buf);
        return decoder.decode(buf.subarray(0, n || 0));
      }

      // Read server greeting
      const greeting = new Uint8Array(1024);
      await conn.read(greeting);
      console.log("Server greeting:", decoder.decode(greeting));

      // EHLO
      let response = await sendCommand(`EHLO localhost`);
      console.log("EHLO response:", response);

      // AUTH LOGIN
      response = await sendCommand(`AUTH LOGIN`);
      console.log("AUTH response:", response);

      // Send username (base64)
      response = await sendCommand(btoa(SMTP_USER));
      console.log("Username response:", response);

      // Send password (base64)
      response = await sendCommand(btoa(SMTP_PASS));
      console.log("Password response:", response);

      if (!response.startsWith("235")) {
        conn.close();
        throw new Error("SMTP Authentication failed: " + response);
      }

      // MAIL FROM
      response = await sendCommand(`MAIL FROM:<${SMTP_FROM}>`);
      console.log("MAIL FROM response:", response);

      // RCPT TO
      response = await sendCommand(`RCPT TO:<${to}>`);
      console.log("RCPT TO response:", response);

      // DATA
      response = await sendCommand(`DATA`);
      console.log("DATA response:", response);

      // Send email content
      await conn.write(encoder.encode(emailContent + "\r\n.\r\n"));
      const dataResponse = new Uint8Array(1024);
      await conn.read(dataResponse);
      console.log("Email sent response:", decoder.decode(dataResponse));

      // QUIT
      await sendCommand(`QUIT`);
      conn.close();

      console.log(`Warden email sent successfully to ${to}`);

      return new Response(
        JSON.stringify({ success: true, message: "Email sent successfully" }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    } catch (smtpError) {
      console.error("SMTP Error:", smtpError);
      throw smtpError;
    }
  } catch (error) {
    console.error("Error sending email:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Failed to send email",
        details: String(error)
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
