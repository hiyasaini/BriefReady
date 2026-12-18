import { it } from "vitest";
import { runDriftEval } from "./drift-runner";

it("scope drift with Gemini", async () => { await runDriftEval("ai"); }, 30 * 60_000);
