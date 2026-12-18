import { geminiConfig, isGeminiConfigured, modelPlan } from "@/lib/server/gemini";
import { cloudConfig, demoAccount, googleSignInEnabled, isLocalHost } from "@/lib/server/auth";
import { ok } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const cloud = cloudConfig();
  const cfg = geminiConfig();
  let model = cfg.model;
  let modelWarning: string | null = null;
  if (isGeminiConfigured()) {
    // the model that would be asked first right now (Google retires names, so this checks what the key can use)
    const plan = await modelPlan();
    model = plan.models[0] ?? cfg.model;
    if (cfg.pinned && plan.unavailable.includes(cfg.model)) {
      modelWarning = `GEMINI_MODEL "${cfg.model}" is not available to this key, so BriefReady uses ${model} instead. Remove GEMINI_MODEL or change it.`;
    }
  }
  // The anon key is public by design; the AI key never leaves the server.
  return ok({
    aiConfigured: isGeminiConfigured(), model, modelWarning, accounts: cloud.enabled ? { url: cloud.url, anonKey: cloud.anonKey, google: googleSignInEnabled(), demoAccount: demoAccount() } : null,
    // no accounts: allowed only as local development on the developer's own computer
    localDev: !cloud.enabled && isLocalHost(req),
  });
}
