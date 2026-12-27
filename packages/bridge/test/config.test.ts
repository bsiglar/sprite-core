import { spawn } from "node:child_process";
import { mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { loadConfig } from "../src/config.js";

it("another copy never reads a half-saved config", async () => {
  const home = mkdtempSync(join(tmpdir(), "oc-"));
  process.env.OPENCOMS_HOME = home;
  const code = `
    const { saveConfig } = await import(${JSON.stringify(new URL("../src/config.ts", import.meta.url).href)});
    for (let i = 0; i < 1500; i++) saveConfig({ relayUrl: "http://x", tools: { grok: Array(500).fill("server__tool") } });`;
  const saving = spawn(process.execPath, ["--import", "tsx", "--input-type=module", "-e", code], { cwd: fileURLToPath(new URL("..", import.meta.url)), env: process.env, stdio: ["ignore", "inherit", "inherit"] });
  let done: number | null | undefined;
  saving.on("close", (c) => (done = c));
  let read = 0;
  try {
    while (done === undefined) {
      for (let i = 0; i < 50; i++) if (loadConfig().relayUrl) read++;
      await new Promise((r) => setTimeout(r));
    }
  } finally {
    saving.kill();
    delete process.env.OPENCOMS_HOME;
  }
  expect(done).toBe(0);
  expect(read).toBeGreaterThan(100);
  expect(readdirSync(home)).toEqual(["config.json"]);
}, 60_000);
