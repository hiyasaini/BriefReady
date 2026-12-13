"use client";
import { useEffect, useState } from "react";
import { getServerStatus } from "@/lib/cloud/config";

export type AiStatus = { state: "loading" } | { state: "ready"; aiConfigured: boolean; model: string; modelWarning: string | null } | { state: "error" };

let cache: AiStatus | null = null;

export function useAiStatus(): AiStatus {
  const [s, setS] = useState<AiStatus>(cache ?? { state: "loading" });
  useEffect(() => {
    if (cache) return;
    let alive = true;
    getServerStatus()
      .then((st) => {
        cache = { state: "ready", aiConfigured: st.aiConfigured, model: st.model, modelWarning: st.modelWarning };
        if (alive) setS(cache);
      })
      .catch(() => alive && setS({ state: "error" }));
    return () => {
      alive = false;
    };
  }, []);
  return s;
}
