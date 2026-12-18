#!/usr/bin/env node
/**
 * npm run check:accounts
 *
 * Checks your Supabase setup for BriefReady accounts, step by step, and says exactly what to fix.
 * Reads .env.local (and the environment). Prints no secrets (the demo password is public by design).
 * Makes no changes, except the row-level-security probe, which tries one insert that must be REJECTED
 * (if it is accepted, it is deleted again).
 */
import fs from "node:fs";

const env = { ...readEnvFile(".env.local"), ...process.env };
const RAW_URL = (env.SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
const URL_ = RAW_URL.replace(/\/+$/, "").replace(/\/(rest|auth)\/v1$/, ""); // same clean-up as the app
const KEY = (env.SUPABASE_ANON_KEY ?? env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
const DEMO_EMAIL = (env.DEMO_ACCOUNT_EMAIL ?? "").trim();
const DEMO_PW = env.DEMO_ACCOUNT_PASSWORD ?? "";

let failed = 0;
const ok = (m) => console.log(`  ✓ ${m}`);
const warn = (m, fix) => console.log(`  ! ${m}${fix ? `\n      → ${fix}` : ""}`);
const fail = (m, fix) => { failed++; console.log(`  ✗ ${m}${fix ? `\n      → ${fix}` : ""}`); };

function readEnvFile(path) {
  try {
    return Object.fromEntries(
      fs.readFileSync(path, "utf8").split(/\r?\n/)
        .filter((l) => /^\s*[A-Z0-9_]+\s*=/.test(l))
        .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^(['"])(.*)\1$/, "$2")]; }),
    );
  } catch { return {}; }
}
function jwtRole(k) {
  try { return JSON.parse(Buffer.from(k.split(".")[1], "base64url").toString()).role ?? null; } catch { return null; }
}
async function call(path, init = {}) {
  const res = await fetch(`${URL_}${path}`, { ...init, headers: { apikey: KEY, "Content-Type": "application/json", ...(init.headers ?? {}) }, signal: AbortSignal.timeout(10_000) });
  let body = null;
  try { body = await res.json(); } catch { /* empty body */ }
  return { status: res.status, body };
}

console.log("\nBriefReady · accounts setup check\n");

/* 1. settings */
console.log("1. Settings");
if (!URL_ || !KEY) {
  fail("SUPABASE_URL and SUPABASE_ANON_KEY are not both set.", "Add them to .env.local (Supabase → Project Settings → API). Without them the app only runs on localhost, as local development; a deployed site stays locked.");
  finish();
}
if (RAW_URL.replace(/\/+$/, "") !== URL_) warn(`SUPABASE_URL ends in "${RAW_URL.slice(URL_.length)}". BriefReady removes it, but set it to ${URL_} to be safe (in Vercel too).`);
if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(URL_)) warn(`SUPABASE_URL is "${URL_}". It usually looks like https://abcd1234.supabase.co`);
else ok("SUPABASE_URL looks right");
if (KEY.startsWith("sb_secret_") || jwtRole(KEY) === "service_role") {
  fail("SUPABASE_ANON_KEY is a SECRET (service_role) key. It bypasses row-level security and must never reach a browser.", "Use the anon / publishable key instead, and rotate this secret key in Supabase now.");
  finish();
}
ok("SUPABASE_ANON_KEY is a public (anon / publishable) key");

/* 2. reachability + auth settings */
console.log("\n2. Supabase Auth");
let settings = null;
try {
  const r = await call("/auth/v1/settings");
  if (r.status === 401 || r.status === 403) fail("Supabase rejected the anon key.", "Copy the anon / publishable key again from Project Settings → API.");
  else if (r.status >= 400) fail(`Auth answered ${r.status}.`, "Check SUPABASE_URL.");
  else { settings = r.body; ok("Auth service reachable"); }
} catch (e) {
  fail(`Could not reach ${URL_} (${e.name === "TimeoutError" ? "timed out" : e.message}).`, "Check SUPABASE_URL and your internet connection. Paused free projects must be resumed in the dashboard.");
  finish();
}
if (settings) {
  if (settings.disable_signup) warn("New sign-ups are disabled in Supabase, so 'Create account' will fail.", "Authentication → Sign In / Providers → allow new users to sign up.");
  if (settings.mailer_autoconfirm === false) warn("Email confirmation is ON: new users must click an emailed link before they can sign in, and Supabase's built-in email sends only a few messages an hour.", "For judging, turn it off: Authentication → Sign In / Providers → Email → untick 'Confirm email'. The demo account works either way.");
  else ok("New users can sign in straight after creating an account");
  if (settings.external?.google === true) ok("Google sign-in is enabled in Supabase (set GOOGLE_SIGN_IN=on to show the button)");
}

/* 3. projects table + row-level security */
console.log("\n3. Database (run supabase/schema.sql in the SQL Editor)");
const sel = await call("/rest/v1/projects?select=id&limit=1");
if (sel.status === 404 || sel.body?.code === "PGRST205" || sel.body?.code === "42P01") {
  fail("The projects table does not exist.", "Supabase → SQL Editor → paste all of supabase/schema.sql → Run.");
} else if (sel.status === 401 || sel.status === 403 || sel.body?.code === "42501") {
  ok("projects table exists and is closed to people who are not signed in");
  const probe = await call("/rest/v1/projects", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ user_id: "00000000-0000-0000-0000-000000000000", id: "rls-probe", name: "rls probe", project_type: "other", data: { id: "rls-probe" } }) });
  if (probe.status === 201) {
    fail("An insert without signing in was ACCEPTED.", "Run supabase/schema.sql again, then rerun this check.");
    await call("/rest/v1/projects?id=eq.rls-probe&user_id=eq.00000000-0000-0000-0000-000000000000", { method: "DELETE" });
  } else ok("Writes from people who are not signed in are rejected");
} else if (sel.status >= 400) {
  fail(`Reading projects failed (${sel.status}${sel.body?.message ? `: ${sel.body.message}` : ""}).`, "Run supabase/schema.sql again.");
} else {
  ok("projects table exists");
  if (Array.isArray(sel.body) && sel.body.length > 0) fail("Projects are readable WITHOUT signing in, so row-level security is off.", "Run supabase/schema.sql again: it enables RLS and adds the policies.");
  const probe = await call("/rest/v1/projects", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ user_id: "00000000-0000-0000-0000-000000000000", id: "rls-probe", name: "rls probe", project_type: "other", data: { id: "rls-probe" } }) });
  if (probe.status === 201) {
    fail("An insert without signing in was ACCEPTED: row-level security is not protecting the table.", "Run supabase/schema.sql again, then rerun this check.");
    await call("/rest/v1/projects?id=eq.rls-probe&user_id=eq.00000000-0000-0000-0000-000000000000", { method: "DELETE" });
  } else ok("Row-level security blocks writes from people who are not signed in");
}

/* 4. demo account */
console.log("\n4. Demo account for judges (DEMO_ACCOUNT_EMAIL and DEMO_ACCOUNT_PASSWORD)");
if (!DEMO_EMAIL || !DEMO_PW) {
  fail("No demo account set, so judges have no login to use.", "Supabase → Authentication → Users → Add user → Create new user (tick Auto Confirm User). Then set DEMO_ACCOUNT_EMAIL and DEMO_ACCOUNT_PASSWORD to the same email and password.");
} else {
  const r = await call("/auth/v1/token?grant_type=password", { method: "POST", body: JSON.stringify({ email: DEMO_EMAIL, password: DEMO_PW }) });
  if (r.status === 200 && r.body?.access_token) {
    ok(`Demo account ${DEMO_EMAIL} signs in`);
    const own = await call("/rest/v1/projects?select=id&limit=1", { headers: { Authorization: `Bearer ${r.body.access_token}` } });
    if (own.status === 200) ok("Signed-in users can read their own projects");
    else fail(`A signed-in user could not read projects (${own.status}).`, "Run supabase/schema.sql again.");
    await call("/auth/v1/logout", { method: "POST", headers: { Authorization: `Bearer ${r.body.access_token}` } });
  } else if (/not confirmed/i.test(r.body?.msg ?? r.body?.error_description ?? r.body?.message ?? "")) {
    fail("The demo account's email is not confirmed.", "Authentication → Users → open the user → Confirm email (or recreate it with Auto Confirm ticked).");
  } else {
    fail("The demo account could not sign in.", "Check DEMO_ACCOUNT_EMAIL / DEMO_ACCOUNT_PASSWORD match the user you created in Authentication → Users.");
  }
}

console.log("\n5. Still to do by hand");
console.log("  • Authentication → URL Configuration: set Site URL to your live link and add <live link>/auth/reset and <live link>/app/** to Redirect URLs.");
console.log("  • On Vercel, set the same SUPABASE_URL, SUPABASE_ANON_KEY, DEMO_ACCOUNT_EMAIL and DEMO_ACCOUNT_PASSWORD, then redeploy.");
finish();

function finish() {
  console.log(failed ? `\n${failed} ${failed === 1 ? "problem" : "problems"} to fix. Fix them and run this again.\n` : "\nAll checks passed. Accounts are ready.\n");
  process.exit(failed ? 1 : 0);
}
