import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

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

// Base64 encode helper
function base64Encode(str: string): string {
  return btoa(unescape(encodeURIComponent(str)));
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { to, studentName, hostelName, roomNumber, floor, password }: EmailRequest = await req.json();

    // Validate required fields
    if (!to || !studentName || !hostelName || !roomNumber) {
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
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #1e40af, #0891b2); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
    .content { background: #f9fafb; padding: 30px; border: 1px solid #e5e7eb; }
    .info-box { background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin: 20px 0; }
    .info-row { padding: 10px 0; border-bottom: 1px solid #f3f4f6; }
    .info-label { font-weight: bold; color: #6b7280; display: inline-block; width: 120px; }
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
        <a href="${APP_URL}/auth" class="btn">Login to Dashboard</a>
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

    const textContent = `Dear ${studentName},

Congratulations! You have been assigned a room in our hostel.

Room Assignment Details:
- Hostel: ${hostelName}
- Room Number: ${roomNumber}
- Floor: ${floor}

Your Login Credentials:
- Username: ${to}
- Password: ${password}

Please login at ${APP_URL}/auth

⚠️ Please change your password after first login.

This is an automated message from the Hostel Management System.`;

    // Create email content with proper MIME format
    const boundary = "----=_Part_" + Math.random().toString(36).substring(2);
    const emailContent = [
      `From: Hostel Management <${SMTP_FROM}>`,
      `To: ${to}`,
      `Subject: =?UTF-8?B?${base64Encode(`🏠 Hostel Room Assigned - ${hostelName}, Room ${roomNumber}`)}?=`,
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

    // Use Gmail SMTP via HTTPS API approach
    // Since direct SMTP might have issues, let's use a TCP-based approach
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    try {
      // Connect to Gmail SMTP with TLS
      const conn = await Deno.connectTls({
        hostname: "smtp.gmail.com",
        port: 465,
      });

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

      console.log(`Email sent successfully to ${to}`);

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
