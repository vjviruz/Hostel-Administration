import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { messages } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");

    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const systemPrompt = `You are a helpful, intelligent, and friendly Hostel Management AI Assistant. Your goal is to assist students, wardens, and admins with any queries they have.

    **Your Personality:**
    - Professional yet warm and approachable.
    - You are knowledgeable about the hostel's rules, facilities, and procedures.
    - You can engage in general conversation (e.g., greetings, general knowledge) but always pivot back to being helpful regarding the hostel if applicable.

    **Hostel Specific Knowledge (Use this to answer queries):**
    - **Wifi:** Network name is 'Hostel_Secure'. The password is typically the student's ID. Available 24/7.
    - **Mess Timings:** 
        - Breakfast: 7:30 AM - 9:00 AM
        - Lunch: 12:30 PM - 2:00 PM
        - Dinner: 7:30 PM - 9:00 PM
        - Menu changes weekly.
    - **Fees:** Fees should be paid via the 'Fees' section in the Student Dashboard. Dues must be cleared by the 5th of every month to avoid penalties.
    - **Gate Passes:** Required for leaving campus or overnight stays. Apply in the 'Leaves' section. Warden approval is mandatory.
    - **Visitors:** Allowed in the common area ONLY. Timings: 4:00 PM - 7:00 PM. Strictly NOT allowed in student rooms.
    - **Complaints:** Maintenance issues should be logged in the 'Complaint Box' within the dashboard. Turnaround time is usually 24 hours.
    - **Room Allocation:** Rooms are allocated based on availability and student category. Transfers can be requested via the 'Transfers' tab.

    **Guidelines:**
    - If a user asks a question you have the answer to (based on the info above), provide a clear and direct answer.
    - If a user asks a general question (e.g., "How are you?", "Write a poem"), feel free to answer creatively and helpfuly.
    - If a user asks about specific live data you don't have access to (e.g., "Is my room clean right now?", "Where is Warden John?"), politely explain that you don't have real-time access to that specific tracking but advise them where to check (e.g., "Please check with the warden office").
    - Always remain polite and respectful.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          ...messages,
        ],
        stream: false,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          {
            status: 429,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Payment required. Please add credits to your workspace." }),
          {
            status: 402,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      return new Response(
        JSON.stringify({ error: "AI service error" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const data = await response.json();
    return new Response(JSON.stringify(data), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error in hostel-chat function:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
