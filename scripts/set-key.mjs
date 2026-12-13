#!/usr/bin/env node
// Saves your Gemini API key once on this computer, outside the project folder,
// so every copy of BriefReady here uses it automatically. Never committed or uploaded.
//   npm run set-key            ask for the key, check it with Google, save it
//   npm run set-key -- --remove  delete the saved key
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline/promises";

const dir = path.join(os.homedir(), ".briefready");
const file = path.join(dir, "gemini-key");

if (process.argv.includes("--remove")) {
  fs.rmSync(file, { force: true });
  console.log("Saved key removed from this computer.");
  process.exit(0);
}

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const key = (await rl.question("Paste your Gemini API key and press Enter: ")).trim();
rl.close();
if (!key) { console.log("No key entered. Nothing saved."); process.exit(1); }

process.stdout.write("Checking the key with Google... ");
try {
  const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", { headers: { "x-goog-api-key": key } });
  if (res.status === 400 || res.status === 401 || res.status === 403) {
    console.log("rejected.\nGoogle did not accept this key. Nothing saved. Copy it again from aistudio.google.com.");
    process.exit(1);
  }
  console.log(res.ok ? "OK." : `could not confirm (HTTP ${res.status}); saving anyway.`);
} catch {
  console.log("could not reach Google (offline?); saving anyway.");
}

fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
fs.writeFileSync(file, key + "\n", { mode: 0o600 });
console.log(`Saved. Every copy of BriefReady on this computer will now use it.\n(Stored in ${file}, outside the project, so it is never uploaded.)`);
console.log("If the app is running, it picks the key up within 30 seconds; or restart it.");
