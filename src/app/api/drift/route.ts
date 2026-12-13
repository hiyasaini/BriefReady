import { driftRequestSchema } from "@/lib/schemas";
import { isGeminiConfigured } from "@/lib/server/gemini";
import { fail, fromUnknown, fromZod, guard, ok, rateLimited } from "@/lib/server/http";
import { checkDrift } from "@/lib/server/run";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** POST a later client message with the project's scope; returns a verified Scope Drift check. Never changes the scope. */
export async function POST(req: Request) {
  const denied = await guard(req);
  if (denied) return denied;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail("invalid_input", "The request body must be JSON.", false);
  }
  const parsed = driftRequestSchema.safeParse(body);
  if (!parsed.success) return fromZod(parsed.error);
  if (!isGeminiConfigured()) {
    return fail("not_configured", "AI checks are not configured on this server. Run npm run set-key (or add GEMINI_API_KEY) and restart.", false);
  }
  if (rateLimited(req)) return fail("rate_limited", "Too many requests in a short time. Wait a minute and try again.", true);
  try {
    return ok(await checkDrift(parsed.data));
  } catch (err) {
    return fromUnknown(err);
  }
}
