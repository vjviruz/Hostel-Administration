import { createClient } from "@supabase/supabase-js";
import { generatePassword } from "../src/utils/helpers";
import * as dotenv from "dotenv";

dotenv.config();

const supabaseUrl = process.env.VITE_SUPABASE_URL || "";
const supabaseAnonKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || "";

if (!supabaseUrl || !supabaseAnonKey) {
    console.error("Missing Supabase URL or Anon Key");
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseAnonKey);

const TEST_COUNT = 10; // Number of concurrent requests

async function runStressTest() {
    console.log(`Starting stress test with ${TEST_COUNT} concurrent requests...`);

    const requests = Array.from({ length: TEST_COUNT }).map(async (_, i) => {
        const email = `stress_test_${Date.now()}_${i}@example.com`;
        const payload = {
            email,
            password: generatePassword(),
            fullName: `Stress User ${i}`,
            phone: "1234567890",
            department: "Test Dept",
            regNo: `STRESS${Date.now()}${i}`,
            hostelId: "test-hostel-id", // Replace with valid ID for real test
            roomId: "test-room-id"
        };

        const start = performance.now();
        try {
            const { data, error } = await supabase.functions.invoke("create-student-user", {
                body: payload
            });
            const duration = performance.now() - start;

            if (error) return { status: "error", error, duration };
            if (data?.error) return { status: "fail", error: data.error, duration };
            return { status: "success", email, duration };
        } catch (e: any) {
            return { status: "crash", error: e.message, duration: performance.now() - start };
        }
    });

    const results = await Promise.all(requests);

    const successCount = results.filter(r => r.status === "success").length;
    const avgDuration = results.reduce((sum, r) => sum + r.duration, 0) / results.length;

    console.log("\nResults:");
    console.log(`Total Requests: ${TEST_COUNT}`);
    console.log(`Success: ${successCount}`);
    console.log(`Failed: ${TEST_COUNT - successCount}`);
    console.log(`Avg Duration: ${avgDuration.toFixed(2)}ms`);

    if (successCount < TEST_COUNT) {
        console.log("Failures:", results.filter(r => r.status !== "success"));
    }
}

runStressTest();
