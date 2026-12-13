import { NextResponse } from "next/server";
import { ExtractError, MAX_TEXT_CHARS, MAX_UPLOAD_BYTES, extractText, kindFor } from "@/lib/server/extract";
import { fail, guard, ok } from "@/lib/server/http";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const denied = await guard(req);
  if (denied) return denied;
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_UPLOAD_BYTES + 64 * 1024) return fail("invalid_input", "The file is larger than 2 MB. Paste the relevant part of the message instead.", false);
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("invalid_input", "No file was received. Try again.", true);
  }
  const file = form.get("file");
  if (!(file instanceof File)) return fail("invalid_input", "No file was received. Try again.", true);
  if (file.size === 0) return fail("invalid_input", "The file is empty.", false);
  if (file.size > MAX_UPLOAD_BYTES) return fail("invalid_input", "The file is larger than 2 MB. Paste the relevant part of the message instead.", false);
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const kind = kindFor(file.name, bytes);
    const full = await extractText(kind, bytes);
    return ok({ text: full.slice(0, MAX_TEXT_CHARS), truncated: full.length > MAX_TEXT_CHARS, kind, chars: full.length });
  } catch (e) {
    if (e instanceof ExtractError) return fail("invalid_input", e.message, false);
    // Never log file contents.
    console.error("[briefready] extract failed:", (e as Error)?.name ?? "Error");
    return fail("invalid_input", "The file could not be read. It may be damaged or password-protected. Paste the text instead.", true);
  }
}

export function GET() {
  return NextResponse.json({ ok: false }, { status: 405 });
}
