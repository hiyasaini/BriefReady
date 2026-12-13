import { it } from "vitest";
import { runEval } from "./runner";

it("accuracy with the built-in rules", async () => { await runEval("rules"); }, 120_000);
