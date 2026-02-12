import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface EmailRequest {
    type: 'assignment' | 'transfer' | 'room_change';
    to: string;
    studentName: string;
    hostelName: string;
    roomNumber: string;
    floor: number | string;
    password?: string; // Optional, only for 'assignment'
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
        const { type, to, studentName, hostelName, roomNumber, floor, password }: EmailRequest = await req.json();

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

        let subject = "";
        let htmlBody = "";
        let textBody = "";

        switch (type) {
            case 'assignment':
                subject = `🏠 Hostel Room Assigned - ${hostelName}`;
                htmlBody = `
          <h2>🏠 Hostel Room Assigned!</h2>
          <p>Dear <strong>${studentName}</strong>,</p>
          <p>Congratulations! You have been assigned a room in our hostel.</p>
          <div style="background: #f3f4f6; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <h3>🏢 Details</h3>
            <p><strong>Hostel:</strong> ${hostelName}</p>
            <p><strong>Room:</strong> ${roomNumber}</p>
            <p><strong>Floor:</strong> ${floor}</p>
          </div>
          <div style="background: #fffbeb; padding: 15px; border-radius: 8px; border: 1px solid #f59e0b; margin: 20px 0;">
            <h3>🔐 Login Credentials</h3>
            <p><strong>Username:</strong> ${to}</p>
            <p><strong>Password:</strong> ${password}</p>
            <p style="color: #b45309; font-size: 0.9em;">⚠️ Change your password after login.</p>
          </div>
        `;
                textBody = `Dear ${studentName},\n\nYou have been assigned a room.\n\nHostel: ${hostelName}\nRoom: ${roomNumber}\nFloor: ${floor}\n\nUsername: ${to}\nPassword: ${password}`;
                break;

            case 'transfer':
                subject = `✅ Hostel Transfer Approved - ${hostelName}`;
                htmlBody = `
          <h2>✅ Hostel Transfer Approved!</h2>
          <p>Dear <strong>${studentName}</strong>,</p>
          <p>Your transfer request has been approved and you have been moved to a new room.</p>
          <div style="background: #ecfdf5; padding: 15px; border-radius: 8px; border: 1px solid #10b981; margin: 20px 0;">
            <h3>📍 New Location</h3>
            <p><strong>Hostel:</strong> ${hostelName}</p>
            <p><strong>Room:</strong> ${roomNumber}</p>
            <p><strong>Floor:</strong> ${floor}</p>
          </div>
          <p>Please move to your new room as per hostel rules.</p>
        `;
                textBody = `Dear ${studentName},\n\nYour transfer is approved.\n\nNew Hostel: ${hostelName}\nNew Room: ${roomNumber}\nNew Floor: ${floor}`;
                break;

            case 'room_change':
                subject = `🔄 Hostel Room Changed - ${hostelName}`;
                htmlBody = `
          <h2>🔄 Room Changed</h2>
          <p>Dear <strong>${studentName}</strong>,</p>
          <p>Your room assignment has been updated.</p>
          <div style="background: #eff6ff; padding: 15px; border-radius: 8px; border: 1px solid #3b82f6; margin: 20px 0;">
            <h3>📍 New Details</h3>
            <p><strong>Hostel:</strong> ${hostelName}</p>
            <p><strong>Room:</strong> ${roomNumber}</p>
            <p><strong>Floor:</strong> ${floor}</p>
          </div>
        `;
                textBody = `Dear ${studentName},\n\nYour room has been changed.\n\nNew Hostel: ${hostelName}\nNew Room: ${roomNumber}\nNew Floor: ${floor}`;
                break;
        }

        const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .btn { display: inline-block; background: #2563eb; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; margin-top: 20px; }
        </style>
      </head>
      <body>
        <div class="container">
          ${htmlBody}
          <center><a href="${APP_URL}" class="btn">Go to Dashboard</a></center>
          <p style="font-size: 12px; color: #666; margin-top: 30px; text-align: center;">Hostel Management System</p>
        </div>
      </body>
      </html>
    `;

        // Create email content
        const boundary = "----=_Part_" + Math.random().toString(36).substring(2);
        const emailContent = [
            `From: Hostel Management <${SMTP_FROM}>`,
            `To: ${to}`,
            `Subject: =?UTF-8?B?${base64Encode(subject)}?=`,
            `MIME-Version: 1.0`,
            `Content-Type: multipart/alternative; boundary="${boundary}"`,
            ``,
            `--${boundary}`,
            `Content-Type: text/plain; charset=UTF-8`,
            `Content-Transfer-Encoding: 7bit`,
            ``,
            textBody,
            ``,
            `--${boundary}`,
            `Content-Type: text/html; charset=UTF-8`,
            `Content-Transfer-Encoding: 7bit`,
            ``,
            htmlContent,
            ``,
            `--${boundary}--`,
        ].join("\r\n");

        // Connect to Gmail SMTP
        const encoder = new TextEncoder();
        const decoder = new TextDecoder();

        try {
            const conn = await Deno.connectTls({ hostname: "smtp.gmail.com", port: 465 });

            async function sendCommand(cmd: string): Promise<string> {
                await conn.write(encoder.encode(cmd + "\r\n"));
                const buf = new Uint8Array(1024);
                const n = await conn.read(buf);
                return decoder.decode(buf.subarray(0, n || 0));
            }

            // Handshake
            await conn.read(new Uint8Array(1024));
            await sendCommand(`EHLO localhost`);
            await sendCommand(`AUTH LOGIN`);
            await sendCommand(btoa(SMTP_USER));
            const authResp = await sendCommand(btoa(SMTP_PASS));

            if (!authResp.startsWith("235")) {
                conn.close();
                throw new Error("SMTP Auth failed");
            }

            await sendCommand(`MAIL FROM:<${SMTP_FROM}>`);
            await sendCommand(`RCPT TO:<${to}>`);
            await sendCommand(`DATA`);
            await conn.write(encoder.encode(emailContent + "\r\n.\r\n"));
            await conn.read(new Uint8Array(1024));
            await sendCommand(`QUIT`);
            conn.close();

            return new Response(JSON.stringify({ success: true }), {
                headers: { ...corsHeaders, "Content-Type": "application/json" },
            });

        } catch (e) {
            console.error("SMTP Error", e);
            throw e;
        }

    } catch (error) {
        console.error("Error:", error);
        return new Response(
            JSON.stringify({ error: error instanceof Error ? error.message : "Internal Server Error" }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
    }
});
