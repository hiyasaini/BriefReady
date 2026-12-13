import { it } from "vitest";
import { runEval } from "./runner";

it("accuracy with Gemini", async () => { await runEval("ai"); }, 30 * 60_000);
