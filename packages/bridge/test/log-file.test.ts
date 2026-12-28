import { mkdtempSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, expect, it } from "vitest";
import { keepLine, logPath, readLog, scrub } from "../src/log-file.js";

beforeEach(() => {
  process.env.OPENCOMS_HOME = mkdtempSync(join(tmpdir(), "oc-"));
});

it("notes lines with their time, and stays small", () => {
  expect(readLog()).toBe("");
  for (let i = 0; i < 200; i++) keepLine(`line ${i}\nmore`, 1000);
  const text = readLog();
  expect(text).toMatch(/^\d\d-\d\d \d\d:\d\d:\d\d\.\d{3} {2}computer {2}line 199\n\tmore$/m);
  expect(text).not.toContain("line 1\n");
  expect(text.length).toBeLessThan(2300);
  if (process.platform !== "win32") expect(statSync(logPath()).mode & 0o077).toBe(0);
});

it("leaves out keys and addresses that an error quotes", () => {
  for (const [text, secret] of [
    ["scan opencoms://pair?r=x&c=123456", "123456"],
    ["wss://relay/v0/ws?token=b_abc.def123456", "def123456"],
    ["Authorization: Bearer abcdef-ghi", "abcdef-ghi"],
    ["Incorrect API key provided: sk-proj-abcdefghijklmnopqrst", "abcdefghijklmnopqrst"],
    ["https://relay/mcp/p_1/verysecret", "verysecret"],
    ["got 9f8e7d6c5b4a39281706f5e4d3c2b1a0 back", "9f8e7d6c"],
    ["signed in as someone@example.com", "someone"],
  ] as const) expect(scrub(text)).not.toContain(secret);
  expect(scrub("Claude replied in 4.2s, 120 characters")).toBe("Claude replied in 4.2s, 120 characters");
  keepLine("token=abcdefgh");
  expect(readFileSync(logPath(), "utf8")).not.toContain("abcdefgh");
});
