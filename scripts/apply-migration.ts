import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";
import * as fs from "fs";
import * as path from "path";

dotenv.config();

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
    console.error("Missing Supabase credentials in .env");
    process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
    auth: {
        autoRefreshToken: false,
        persistSession: false
    }
});

async function runMigration() {
    const migrationPath = path.join(process.cwd(), "supabase", "migrations", "20260123_audit_blockchain.sql");

    console.log(`Reading migration file: ${migrationPath}`);
    try {
        const sql = fs.readFileSync(migrationPath, "utf-8");

        console.log("Applying migration to Supabase...");

        // Supabase JS client doesn't support raw SQL execution directly on the 'public' schema easily 
        // without the pg_net extension or via the dashboard.
        // HOWEVER, we can use the 'postgres' connection if we had one, OR we can use
        // a remote procedure call (RPC) if one exists.
        // BUT, since we are setting up the structure, we probably can't use RPC yet.

        // WORKAROUND: We will instruct the user to run this in the Dashboard SQL Editor
        // because programmatic SQL execution requires a direct Postgres connection string (postgres://...)
        // which isn't always available in the .env (only the HTTP URL is).

        // Let's check if we have a direct connection string.
        // If not, we fall back to manual instruction.

        console.log("\n⚠️  NOTICE: Standard Supabase Client cannot execute raw DDL (CREATE TABLE, etc).");
        console.log("Please copy the content of 'supabase/migrations/20260123_audit_blockchain.sql'");
        console.log("and run it in your Supabase Dashboard > SQL Editor.");

    } catch (e: any) {
        console.error("Error reading file:", e.message);
    }
}

runMigration();
