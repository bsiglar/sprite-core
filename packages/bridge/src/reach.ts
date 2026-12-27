import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { stripVTControlCharacters } from "node:util";
import { openBrowser } from "./accounts/chatgpt-auth.js";
import { onPath, run, start } from "./adapters/spawn.js";
import { writeWhole } from "./config.js";

/** What these commands need from the computer, so that tests can stand in for it. */
export interface ReachWorld {
  has(cmd: string): Promise<boolean>;
  run(cmd: string, args: string[]): Promise<{ code: number | null; stdout: string; stderr: string }>;
  /** undefined when there is no such file */
  read(file: string): Promise<string | undefined>;
  write(file: string, text: string): void;
  copy(text: string): Promise<boolean>;
  open(url: string): void;
}

const NAME = "opencoms";

interface Tool {
  cmd: string;
  name: string;
  /** its own commands, where it has them */
  add?: (url: string) => string[];
  remove?: string[];
  /** its settings file, for what it has no command for */
  file?: () => string;
}

/** Tools that take a remote MCP server for every chat of theirs on this computer. */
const TOOLS: Tool[] = [
  // https://code.claude.com/docs/en/mcp
  { cmd: "claude", name: "Claude Code", add: (url) => ["mcp", "add", "--transport", "http", "--scope", "user", NAME, url], remove: ["mcp", "remove", "--scope", "user", NAME] },
  // https://learn.chatgpt.com/docs/extend/mcp (the ChatGPT desktop app shares it)
  { cmd: "codex", name: "Codex and the ChatGPT desktop app", add: (url) => ["mcp", "add", NAME, "--url", url], remove: ["mcp", "remove", NAME] },
  // https://docs.grok.com/build/features/mcp-servers
  { cmd: "grok", name: "Grok Build", add: (url) => ["mcp", "add", "--transport", "http", NAME, url], remove: ["mcp", "remove", NAME] },
  // https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-mcp-servers
  { cmd: "copilot", name: "Copilot CLI", add: (url) => ["mcp", "add", "--transport", "http", NAME, url], remove: ["mcp", "remove", NAME] },
  // https://antigravity.google/docs/mcp/
  { cmd: "agy", name: "Antigravity", add: (url) => ["mcp", "add", "--type", "http", NAME, url], remove: ["mcp", "remove", NAME] },
  // https://opencode.ai/docs/mcp-servers (adding again replaces it, and there is no command to remove one)
  { cmd: "opencode", name: "OpenCode", add: (url) => ["mcp", "add", NAME, "--url", url], file: () => join(process.env.XDG_CONFIG_HOME ?? join(homedir(), ".config"), "opencode", "opencode.jsonc") },
  // https://www.kimi.com/code/docs/en/kimi-code-cli/customization/mcp.html
  { cmd: "kimi", name: "Kimi Code", file: () => join(process.env.KIMI_CODE_HOME ?? join(homedir(), ".kimi-code"), "mcp.json") },
  // https://docs.openclaw.ai/tools/mcp
  { cmd: "openclaw", name: "OpenClaw", add: (url) => ["mcp", "add", NAME, "--transport", "streamable-http", "--url", url], remove: ["mcp", "unset", NAME] },
];

/** Where the person adds the address by hand, because the vendor has no other way in. Grok Bot's is in its desktop app, which has no link. */
const PAGES = {
  claude: undefined, // filled in, see openPage
  chatgpt: "https://chatgpt.com/plugins",
  gemini: "https://gemini.google.com/",
  grok: null,
} as const;
export type PageVendor = keyof typeof PAGES;
export const PAGE_VENDORS = Object.keys(PAGES) as PageVendor[];

const realWorld: ReachWorld = {
  has: onPath,
  // From the home folder: some tools save to the project they are started in.
  run: (cmd, args) => run(cmd, args, { timeoutMs: 60_000, cwd: homedir() }),
  read: (file) => readFile(file, "utf8").catch((e: NodeJS.ErrnoException) => {
    if (e.code === "ENOENT") return undefined;
    throw e;
  }),
  write: (file, text) => {
    mkdirSync(dirname(file), { recursive: true });
    writeWhole(file, text);
  },
  copy,
  open: openBrowser,
};

export interface ReachResult { name: string; ok: boolean; line: string }

/**
 * Lets the person's other chats on this computer message the phone, or stops that ([url] undefined).
 * Returns a line for each tool found. The address is a secret, so no line ever holds it.
 */
export async function setReach(url: string | undefined, w: ReachWorld = realWorld): Promise<ReachResult[]> {
  if (url !== undefined) checkAddress(url);
  const lines: ReachResult[] = [];
  for (const t of TOOLS) {
    if (!(await w.has(t.cmd))) continue;
    const done = (ok: boolean, what: string) => void lines.push({ name: t.name, ok, line: `${t.name}: ${what}` });
    try {
      // Also before adding: the address may have been replaced, and a second one of the same name is refused.
      let gone = false;
      if (t.remove) {
        const r = await w.run(t.cmd, t.remove).catch((e: Error) => ({ code: 1, stdout: "", stderr: e.message }));
        gone = r.code === 0;
        // Each says in its own words that there was nothing to remove. Anything else, and it may still have the address.
        const said = `${r.stderr}\n${r.stdout}`.trim();
        if (!url && !gone && !/\bno\b.*\bserver\b|not found/i.test(said)) throw new Error(said);
      } else if (!url) gone = await inFile(t.file!(), undefined, w);
      if (!url) {
        done(true, gone ? "removed" : "wasn't connected");
        continue;
      }
      if (t.add) {
        const r = await w.run(t.cmd, t.add(url));
        if (r.code !== 0) throw new Error(r.stderr || r.stdout);
      } else await inFile(t.file!(), url, w);
      done(true, "connected");
    } catch (e) {
      const why = stripVTControlCharacters((e as Error).message).replaceAll(url ?? "\0", "<address>").trim().split("\n")[0]?.slice(0, 200);
      done(false, `couldn't ${url ? "connect" : "remove it"}${why ? ` (${why})` : ""}`);
    }
  }
  return lines;
}

/** Copies the address and opens the vendor's own page for it. Returns what didn't work, in plain words. */
export async function openPage(vendor: PageVendor, url: string, w: ReachWorld = realWorld): Promise<string | undefined> {
  checkAddress(url);
  if (vendor === "claude") {
    // https://claude.com/docs/connectors/building/directory-vs-custom
    w.open(`https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=OpenComs&connectorUrl=${encodeURIComponent(url)}`);
    return undefined;
  }
  if (!(await w.copy(url))) return "This computer couldn't copy the address. Copy it on the phone instead.";
  const page = PAGES[vendor];
  if (page) w.open(page);
  return undefined;
}

/** It goes to other programs as an argument, so it must be what it says it is. */
function checkAddress(url: string) {
  if (!/^https?:\/\/[\w.:[\]-]+\/[\w./~-]+$/.test(url)) throw new Error("the relay sent something that isn't an address");
}

/** Adds our entry to a tool's settings file or takes it out, and leaves the rest as it is. Was it there? */
async function inFile(file: string, url: string | undefined, w: ReachWorld): Promise<boolean> {
  const text = await w.read(file);
  if (text === undefined && !url) return false;
  if (!url && !text!.includes(`"${NAME}"`)) return false;
  let all: Record<string, unknown>;
  try {
    all = JSON.parse(text?.trim() || "{}") as Record<string, unknown>;
  } catch {
    // With comments in it, writing it again would lose them.
    throw new Error(url ? `add "${NAME}" to ${file} yourself` : `take "${NAME}" out of ${file} yourself`);
  }
  const key = file.endsWith("mcp.json") ? "mcpServers" : "mcp";
  const servers = { ...(all[key] as Record<string, unknown> | undefined) };
  const had = NAME in servers;
  if (!url && !had) throw new Error(`take "${NAME}" out of ${file} yourself`);
  if (url) servers[NAME] = { url };
  else delete servers[NAME];
  w.write(file, JSON.stringify({ ...all, [key]: servers }, null, 2) + "\n");
  return had;
}

/** To the clipboard, through stdin: a command line can be read by other programs. */
async function copy(text: string): Promise<boolean> {
  const tools: [string, string[]][] = process.platform === "win32" ? [["clip", []]] : process.platform === "darwin" ? [["pbcopy", []]] : [["wl-copy", []], ["xclip", ["-selection", "clipboard"]]];
  for (const [cmd, args] of tools) {
    if (!(await onPath(cmd))) continue;
    const ok = await new Promise<boolean>((done) => {
      const child = start(cmd, args);
      // xclip stays behind to hand the text out, so its going away is what counts, not its output ending.
      child.on("error", () => done(false)).on("exit", (code) => done(code === 0));
      child.stdin.on("error", () => {}).end(text);
    });
    if (ok) return true;
  }
  return false;
}
