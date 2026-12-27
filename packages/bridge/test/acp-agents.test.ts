import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { describeAcp } from "../src/adapters/acp-actions.js";
import { openCodeConfig } from "../src/adapters/acp-agents.js";
import { KimiCodeAdapter, OpenCodeAdapter } from "../src/index.js";
import type { ActionAnswer, ActionRequest, AgentMode, AgentTurn } from "../src/index.js";
import { fakeCli } from "./fake-cli.js";

// Stands in for `opencode acp` 1.19.6 and `kimi acp` 2.9.1, with what the real ones sent on Dec 27 2026.
const FAKE = `#!/usr/bin/env node
const fs = require("node:fs");
const has = (f) => fs.existsSync(__dirname + "/" + f);
const out = (o) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...o }) + "\\n");
const log = (o) => fs.appendFileSync(__dirname + "/log.jsonl", JSON.stringify(o) + "\\n");
const kimi = __filename.includes("kimi");
log({ start: process.argv.slice(2), config: process.env.OPENCODE_CONFIG_CONTENT });
let mode = kimi ? "default" : "build", ask;
const options = () => has("no-modes") ? [] : [{ id: "mode", currentValue: mode }];
const once = [{ optionId: "yes", kind: "allow_once" }, { optionId: "always", kind: "allow_always" }, { optionId: "no", kind: "reject_once" }];
require("node:readline").createInterface({ input: process.stdin }).on("line", (l) => {
  const m = JSON.parse(l), p = m.params, ok = (result) => out({ id: m.id, result });
  log(m);
  const up = (update) => out({ method: "session/update", params: { sessionId: "s1", update } });
  const say = (text) => up({ sessionUpdate: "agent_message_chunk", content: { type: "text", text } });
  if (m.method === "initialize") return ok({ protocolVersion: 1 });
  if (m.method === "session/new") return has("signed-out") ? out({ id: m.id, error: { code: -32000, message: "Authentication required" } }) : ok({ sessionId: "s1", configOptions: options() });
  if (m.method === "session/set_config_option") { mode = p.value; return ok({ configOptions: options() }); }
  if (m.method === "session/prompt") {
    if (!p.prompt[0].text.endsWith("do it") || /full|^auto$/.test(mode)) { say("Done."); return ok({ stopReason: "end_turn" }); }
    ask = m.id;
    const args = { path: "/w/a.txt", content: "one\\ntwo" };
    if (kimi) up({ sessionUpdate: "tool_call", toolCallId: "t1", title: "Write", kind: "edit", status: "pending", content: [{ type: "content", content: { type: "text", text: JSON.stringify(args).slice(0, has("half") ? 20 : 999) } }] });
    const toolCall = kimi
      ? { toolCallId: "t1", title: "Write", content: [{ type: "content", content: { type: "text", text: "Requesting approval to Writing /w/a.txt" } }] }
      : { toolCallId: "t1", title: "/w/a.txt", kind: "edit", rawInput: { filepath: "/w/a.txt", diff: "+one" } };
    return out({ id: 900, method: "session/request_permission", params: { sessionId: "s1", options: once, toolCall } });
  }
  if (m.id === 900) { const yes = m.result.outcome.optionId === "yes"; if (kimi || yes) say(yes ? "Written." : "Fine, I won't."); out({ id: ask, result: { stopReason: "end_turn" } }); }
}).on("close", () => process.exit(0));
`;

const quiet = () => {};
const open: { close(): void }[] = [];
afterEach(() => {
  vi.unstubAllEnvs();
  for (const a of open.splice(0)) a.close();
});

function setup(which: "opencode" | "kimi", o: { mode?: AgentMode; answer?: ActionAnswer; files?: string[] } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "acp-agents-"));
  for (const f of o.files ?? []) writeFileSync(join(dir, f), "");
  const a = new (which === "kimi" ? KimiCodeAdapter : OpenCodeAdapter)({ bin: fakeCli(dir, which, FAKE), cwd: dir });
  const asked: ActionRequest[] = [];
  const refused: AgentMode[] = [];
  const s = { mode: o.mode ?? ("ask" as AgentMode) };
  a.askFirst = async (r) => (asked.push(r), o.answer ?? "allowed");
  a.mode = () => s.mode;
  a.onModeRefused = (m) => void refused.push(m);
  open.push(a);
  const send = (text: string, t: Partial<AgentTurn> = {}) => a.send({ text, thread: "a", history: [], system: "SYS", ...t }, quiet);
  const log = (): any[] => readFileSync(join(dir, "log.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
  const calls = (method: string) => log().filter((l) => l.method === method).map((l) => l.params);
  return { a, dir, s, asked, refused, send, log, calls, modes: () => calls("session/set_config_option").map((p) => p.value) };
}

describe("OpenCode", () => {
  it("works as an agent of its own that asks, whatever the person's settings allow", async () => {
    const t = setup("opencode");
    await t.send("do it");
    expect(t.modes()).toEqual(["opencoms"]);
    expect(t.asked).toEqual([{ title: "Change a file", summary: "/w/a.txt", text: "/w/a.txt\n\n+one" }]);
    const c = JSON.parse(t.log()[0].config);
    expect(c.default_agent).toBe("opencoms");
    expect(c.agent.opencoms.permission).toMatchObject({ "*": "ask", task: "deny", read: { "*.env": "ask" } });
  });

  it("answers nothing at all when it can't be set to ask", async () => {
    const t = setup("opencode", { files: ["no-modes"] });
    await expect(t.send("do it")).rejects.toThrow("it can't be set to ask first");
    expect(t.calls("session/prompt")).toEqual([]);
  });

  it("has no safety check of its own, so there is no Auto to choose", async () => {
    const t = setup("opencode", { mode: "full" });
    expect(t.a.offers()).toEqual(["ask", "full"]);
    expect(await t.send("do it")).toBe("Done.");
    t.s.mode = "auto";
    await t.send("do it");
    expect(t.modes()).toEqual(["opencoms-full", "opencoms"]);
    expect(t.refused).toEqual(["auto"]);
    expect(t.asked).toHaveLength(1);
  });

  it("keeps what the person set for it in the same variable", () => {
    const c = JSON.parse(openCodeConfig('{ model: "a/b", agent: { mine: { mode: "primary" }, opencoms: { permission: "allow" } } }'));
    expect(c.model).toBe("a/b");
    expect(Object.keys(c.agent)).toEqual(["mine", "opencoms", "opencoms-full"]);
    expect(c.agent.opencoms.permission["*"]).toBe("ask");
    expect(JSON.parse(openCodeConfig("{ broken")).default_agent).toBe("opencoms");
  });
});

describe("Kimi Code", () => {
  it("shows all of a change, which its question leaves out", async () => {
    const t = setup("kimi");
    expect(await t.send("do it")).toBe("Written.");
    expect(t.asked).toEqual([{ title: "Change a file", summary: "/w/a.txt", text: "/w/a.txt\n\ncontent:\none\ntwo" }]);
  });

  it("says no by itself when it never said what it would change", async () => {
    const t = setup("kimi", { files: ["half"] });
    await t.send("do it");
    expect(t.asked).toEqual([]);
    expect(t.log().find((l) => l.id === 900 && l.result).result.outcome.optionId).toBe("no");
  });

  it("answers a no in its own words", async () => {
    expect(await setup("kimi", { answer: "denied" }).send("do it")).toBe("Fine, I won't.");
  });

  it("goes by its own names for the modes", async () => {
    const t = setup("kimi", { mode: "auto" });
    await t.send("hi");
    t.s.mode = "full";
    await t.send("hi");
    t.s.mode = "ask";
    await t.send("hi");
    expect(t.modes()).toEqual(["yolo", "auto", "default"]);
  });

  it("is told who it writes for once, and again when that changes", async () => {
    const t = setup("kimi");
    await t.send("one", { history: [{ role: "user", content: "before" }] });
    await t.send("two");
    await t.send("three", { system: "WATCH" });
    const texts = t.calls("session/prompt").map((p) => p.prompt[0].text);
    expect(texts[0]).toMatch(/^Instructions from the OpenComs app[^]*SYS\n\nConversation so far:\nUser: before\n\nUser: one$/);
    expect(texts[1]).toBe("two");
    expect(texts[2]).toMatch(/WATCH\n\nUser: three$/);
  });

  it("says how to sign in, and tries again with the next message", async () => {
    const t = setup("kimi", { files: ["signed-out"] });
    for (let i = 0; i < 2; i++) await expect(t.send("hi")).rejects.toThrow("Kimi Code is not signed in. On the computer, run: kimi login");
    expect(t.calls("session/new")).toHaveLength(2);
  });
});

it("a tool nobody described is refused", () => {
  const options = [{ optionId: "y", kind: "allow_once" }];
  expect(describeAcp({ toolCall: { toolCallId: "x", title: "send_mail" }, options })).toBeUndefined();
  expect(describeAcp({ toolCall: { toolCallId: "x", title: "send_mail" }, options }, { kind: "other", rawInput: { to: "a@b.c" } })?.ask.text).toContain("a@b.c");
});
