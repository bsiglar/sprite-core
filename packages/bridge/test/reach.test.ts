import { expect, it } from "vitest";
import { openPage, type ReachWorld, setReach } from "../src/reach.js";

const URL = "https://relay.example/mcp/p_1/secret";

function world(here: string[], fail: string[] = [], files: Record<string, string> = {}) {
  const ran: string[] = [];
  const w: ReachWorld = {
    has: async (c) => here.includes(c),
    run: async (cmd, args) => {
      ran.push([cmd, ...args].join(" "));
      return args.includes("add") && fail.includes(cmd) ? { code: 1, stdout: "", stderr: `bad server ${URL}\nmore` } : { code: 0, stdout: "", stderr: "" };
    },
    read: async (f) => Object.entries(files).find(([name]) => f.endsWith(name))?.[1],
    write: (f, text) => void (files[f.includes("opencode") ? "opencode.jsonc" : "mcp.json"] = text),
    copy: async (text) => (ran.push(`copy ${text}`), !fail.includes("copy")),
    open: (url) => void ran.push(`open ${url}`),
  };
  return { w, ran, files };
}

it("connects the tools that are here, replacing an older address", async () => {
  const { w, ran } = world(["claude", "codex", "grok"]);
  expect((await setReach(URL, w)).map((l) => l.ok)).toEqual([true, true, true]);
  expect(ran).toEqual([
    "claude mcp remove --scope user opencoms", `claude mcp add --transport http --scope user opencoms ${URL}`,
    "codex mcp remove opencoms", `codex mcp add opencoms --url ${URL}`,
    "grok mcp remove opencoms", `grok mcp add --transport http opencoms ${URL}`,
  ]);
});

it("says what failed without the address", async () => {
  const { w } = world(["claude", "codex"], ["codex"]);
  const lines = await setReach(URL, w);
  expect(lines[1]).toEqual({ name: "Codex and the ChatGPT desktop app", ok: false, line: "Codex and the ChatGPT desktop app: couldn't connect (bad server <address>)" });
  expect(JSON.stringify(lines)).not.toContain("secret");
});

it("takes it back, and leaves tools alone that aren't here", async () => {
  const { w, ran } = world(["grok"]);
  expect(await setReach(undefined, w)).toEqual([{ name: "Grok Build", ok: true, line: "Grok Build: removed" }]);
  expect(ran).toEqual(["grok mcp remove opencoms"]);
  expect(await setReach(URL, world([]).w)).toEqual([]);
});

it("knows each tool's own command", async () => {
  const { w, ran } = world(["copilot", "agy", "openclaw"]);
  await setReach(URL, w);
  expect(ran.filter((r) => r.includes("add"))).toEqual([
    `copilot mcp add --transport http opencoms ${URL}`,
    `agy mcp add --type http opencoms ${URL}`,
    `openclaw mcp add opencoms --transport streamable-http --url ${URL}`,
  ]);
});

it("edits a settings file where there is no command, and keeps the rest of it", async () => {
  const { w, ran, files } = world(["kimi", "opencode"], [], {
    "mcp.json": '{"mcpServers":{"mine":{"url":"https://a.example"}},"other":1}',
    "opencode.jsonc": `{"theme":"x","mcp":{"opencoms":{"type":"remote","url":"${URL}"},"mine":{}}}`,
  });
  expect((await setReach(URL, w)).map((l) => l.ok)).toEqual([true, true]);
  expect(JSON.parse(files["mcp.json"]!)).toEqual({ mcpServers: { mine: { url: "https://a.example" }, opencoms: { url: URL } }, other: 1 });
  expect(ran).toEqual([`opencode mcp add opencoms --url ${URL}`]);
  expect((await setReach(undefined, w)).map((l) => l.line)).toEqual(["OpenCode: removed", "Kimi Code: removed"]);
  expect(JSON.parse(files["mcp.json"]!)).toEqual({ mcpServers: { mine: { url: "https://a.example" } }, other: 1 });
  expect(JSON.parse(files["opencode.jsonc"]!)).toEqual({ theme: "x", mcp: { mine: {} } });
  expect((await setReach(undefined, w)).map((l) => l.line)).toEqual(["OpenCode: wasn't connected", "Kimi Code: wasn't connected"]);
});

it("doesn't touch a settings file it can't read whole", async () => {
  const text = `{ // mine\n "mcp": {"opencoms": {}} }`;
  const { w, files } = world(["opencode"], [], { "opencode.jsonc": text });
  expect((await setReach(undefined, w))[0]).toMatchObject({ ok: false, line: expect.stringMatching(/yourself/) });
  expect(files["opencode.jsonc"]).toBe(text);
});

it("opens the vendor's page with the address ready to paste", async () => {
  const { w, ran } = world([]);
  expect(await openPage("chatgpt", URL, w)).toBeUndefined();
  expect(await openPage("grok", URL, w)).toBeUndefined();
  expect(await openPage("claude", URL, w)).toBeUndefined();
  expect(ran).toEqual([
    `copy ${URL}`, "open https://chatgpt.com/plugins", `copy ${URL}`,
    `open https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=OpenComs&connectorUrl=${encodeURIComponent(URL)}`,
  ]);
  const none = world([], ["copy"]);
  expect(await openPage("gemini", URL, none.w)).toMatch(/couldn't copy/);
  expect(none.ran).toEqual([`copy ${URL}`]);
});

it("hands on nothing that isn't an address", async () => {
  const { w, ran } = world(["claude"]);
  for (const bad of ["--help", "https://x.example/a b", "https://x.example/a&calc", "file:///etc/passwd"]) {
    await expect(setReach(bad, w)).rejects.toThrow("isn't an address");
    await expect(openPage("chatgpt", bad, w)).rejects.toThrow("isn't an address");
  }
  expect(ran).toEqual([]);
});

it("says so when one may still have the address", async () => {
  const { w } = world(["claude", "codex", "grok"]);
  const said: Record<string, string> = { claude: "No user-scoped MCP server found with name: opencoms", codex: "config.toml is locked", grok: "" };
  w.run = async (cmd) => ({ code: 1, stdout: "", stderr: said[cmd]! });
  expect(await setReach(undefined, w)).toEqual([
    { name: "Claude Code", ok: true, line: "Claude Code: wasn't connected" },
    { name: "Codex and the ChatGPT desktop app", ok: false, line: "Codex and the ChatGPT desktop app: couldn't remove it (config.toml is locked)" },
    { name: "Grok Build", ok: false, line: "Grok Build: couldn't remove it" },
  ]);
});
