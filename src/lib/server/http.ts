import "server-only";
import { NextResponse } from "next/server";
import type { ZodError } from "zod";
import type { ApiError, ApiErrorCode } from "../schemas";
import { GeminiError } from "./gemini";

const STATUS: Record<ApiErrorCode, number> = {
  invalid_input: 400,
  not_configured: 503,
  timeout: 504,
  rate_limited: 429,
  auth_failed: 502,
  unauthorized: 401,
  auth_unavailable: 503,
  provider_error: 502,
  malformed_output: 502,
  empty_output: 502,
  no_verified_evidence: 422,
};

export function fail(code: ApiErrorCode, message: string, retryable: boolean) {
  const error: ApiError = { code, message, retryable };
  return NextResponse.json({ ok: false, error }, { status: STATUS[code], headers: { "Cache-Control": "no-store" } });
}

/** Run the session check; returns a response to send back when the caller is not allowed. */
export async function guard(req: Request) {
  const { requireUser } = await import("./auth");
  const a = await requireUser(req);
  if (a.ok) return null;
  return fail(a.status === 401 ? "unauthorized" : "auth_unavailable", a.message, a.status !== 401);
}

export function ok<T>(data: T) {
  return NextResponse.json({ ok: true, data }, { headers: { "Cache-Control": "no-store" } });
}

export function fromZod(err: ZodError) {
  return fail("invalid_input", err.issues[0]?.message ?? "Invalid input.", false);
}

export function fromUnknown(err: unknown) {
  if (err instanceof GeminiError) return fail(err.code, err.message, err.retryable);
  // Never echo raw errors: they can contain request text.
  console.error("[briefready] unexpected server error:", (err as Error)?.name ?? "Error");
  return fail("provider_error", "Something went wrong while analysing. Please try again.", true);
}

/* Best-effort, per-instance rate limit: 12 AI calls per minute per client. */
const WINDOW_MS = 60_000;
const LIMIT = 12;
const hits = new Map<string, number[]>();

export function rateLimited(req: Request): boolean {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  // only calls that are let through count, so a client that waits after a refusal gets in again
  if (recent.length >= LIMIT) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return false;
}
