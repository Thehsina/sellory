import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";

const envPath = resolve(process.cwd(), ".env.local");
if (existsSync(envPath) && typeof process.loadEnvFile === "function") {
  process.loadEnvFile(envPath);
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const demoEmail = (process.env.DEMO_USER_EMAIL || "demo@sellory.app")
  .trim()
  .toLowerCase();
const demoPassword = process.env.DEMO_USER_PASSWORD;

if (!supabaseUrl || !serviceRoleKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local."
  );
  process.exit(1);
}

if (!demoPassword || demoPassword.length < 8) {
  console.error(
    "Missing or invalid DEMO_USER_PASSWORD in .env.local (must be at least 8 characters)."
  );
  process.exit(1);
}

const admin = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

async function findDemoUserIdByEmail(email) {
  let page = 1;
  while (true) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error) {
      throw new Error(`Failed to list auth users: ${error.message}`);
    }
    const match = data.users.find(
      (u) => (u.email || "").toLowerCase() === email
    );
    if (match) return match.id;
    if (data.users.length < 200) return null;
    page += 1;
  }
}

async function ensureDemoUser() {
  const existingId = await findDemoUserIdByEmail(demoEmail);

  if (existingId) {
    const { error } = await admin.auth.admin.updateUserById(existingId, {
      password: demoPassword,
      email_confirm: true,
      user_metadata: {
        full_name: "Demo Visitor",
      },
    });
    if (error) {
      throw new Error(`Failed to update demo auth user: ${error.message}`);
    }
    return existingId;
  }

  const { data, error } = await admin.auth.admin.createUser({
    email: demoEmail,
    password: demoPassword,
    email_confirm: true,
    user_metadata: {
      full_name: "Demo Visitor",
    },
  });

  if (error || !data.user) {
    throw new Error(
      `Failed to create demo auth user: ${error?.message || "unknown error"}`
    );
  }

  return data.user.id;
}

async function main() {
  const demoUserId = await ensureDemoUser();
  console.log(`Demo auth user ready: ${demoEmail} (${demoUserId})`);

  const { data: businessId, error } = await admin.rpc(
    "reset_demo_workspace",
    {
      p_demo_user_id: demoUserId,
    }
  );

  if (error) {
    if (
      error.message?.includes("reset_demo_workspace") ||
      error.code === "PGRST202"
    ) {
      console.error(
        "Database function reset_demo_workspace() not found.\n" +
          "Apply supabase/migrations/202612060001_demo_mode_seed_and_reset.sql to your Supabase project first (SQL Editor or `npx supabase db push`), then re-run `npm run seed:demo`."
      );
      process.exit(1);
    }
    throw new Error(`reset_demo_workspace failed: ${error.message}`);
  }

  console.log(`Demo workspace seeded & reset cleanly: ${businessId}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
