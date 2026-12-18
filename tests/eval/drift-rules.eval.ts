import { it } from "vitest";
import { runDriftEval } from "./drift-runner";

it("scope drift with the built-in rules", async () => { await runDriftEval("rules"); }, 120_000);
