import { analyzeRequestSchema } from "@/lib/schemas";
import { GeminiError, isGeminiConfigured } from "@/lib/server/gemini";
import { fail, fromZod, guard, rateLimited } from "@/lib/server/http";
import { analyzeRequest } from "@/lib/server/run";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * POST /api/analyze
 * Input errors are returned as JSON with an HTTP error status.
 * Once analysis starts, progress is streamed as NDJSON lines:
 *   {"type":"stage",...}  real pipeline steps as they happen
 *   {"type":"result","data":Analysis}
 *   {"type":"error","error":ApiError}
 */
export async function POST(req: Request) {
  const denied = await guard(req);
  if (denied) return denied;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail("invalid_input", "The request body must be JSON.", false);
  }
  const parsed = analyzeRequestSchema.safeParse(body);
  if (!parsed.success) return fromZod(parsed.error);
  if (!isGeminiConfigured()) {
    return fail("not_configured", "AI analysis is not configured on this server. Run npm run set-key (or add GEMINI_API_KEY to the environment) and restart.", false);
  }
  if (rateLimited(req)) return fail("rate_limited", "Too many analyses in a short time. Wait a minute and try again.", true);

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) => controller.enqueue(encoder.encode(JSON.stringify(obj) + "\n"));
      try {
        const analysis = await analyzeRequest(parsed.data, undefined, send);
        send({ type: "result", data: analysis });
      } catch (err) {
        const e =
          err instanceof GeminiError
            ? { code: err.code, message: err.message, retryable: err.retryable }
            : { code: "provider_error", message: "Something went wrong while analysing. Please try again.", retryable: true };
        if (!(err instanceof GeminiError)) console.error("[briefready] analyze failed:", (err as Error)?.name ?? "Error");
        send({ type: "error", error: e });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
