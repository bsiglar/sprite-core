import { onPath, run } from "./adapters/spawn.js";

/** What these commands need from the computer, so that tests can stand in for it. */
export interface ReachWorld {
  has(cmd: string): Promise<boolean>;
  run(cmd: string, args: string[]): Promise<{ code: number | null; stdout: string; stderr: string }>;
}

const NAME = "opencoms";

/**
 * Tools that take a remote MCP server from their own command, for every chat of theirs on this computer.
 * `claude mcp add` https://code.claude.com/docs/en/mcp, `codex mcp add` https://learn.chatgpt.com/docs/extend/mcp
 * (the ChatGPT desktop app shares it), `grok mcp add` https://docs.grok.com/build/features/mcp-servers
 */
const TOOLS = [
  { cmd: "claude", name: "Claude Code", add: (url: string) => ["mcp", "add", "--transport", "http", "--scope", "user", NAME, url], remove: ["mcp", "remove", "--scope", "user", NAME] },
  { cmd: "codex", name: "Codex and the ChatGPT desktop app", add: (url: string) => ["mcp", "add", NAME, "--url", url], remove: ["mcp", "remove", NAME] },
  { cmd: "grok", name: "Grok Build", add: (url: string) => ["mcp", "add", "--transport", "http", NAME, url], remove: ["mcp", "remove", NAME] },
];

const realWorld: ReachWorld = { has: onPath, run: (cmd, args) => run(cmd, args, { timeoutMs: 60_000 }) };

/**
 * Lets the person's other chats on this computer message the phone, or stops that ([url] undefined).
 * Returns a line for each tool found. The address is a secret, so no line ever holds it.
 */
export async function setReach(url: string | undefined, w: ReachWorld = realWorld): Promise<{ ok: boolean; line: string }[]> {
  const lines: { ok: boolean; line: string }[] = [];
  for (const t of TOOLS) {
    if (!(await w.has(t.cmd))) continue;
    // Also before adding: the address may have been replaced, and a second one of the same name is refused.
    const gone = await w.run(t.cmd, t.remove).catch(() => undefined);
    if (!url) {
      lines.push(gone?.code === 0 ? { ok: true, line: `${t.name}: removed` } : { ok: true, line: `${t.name}: wasn't connected` });
      continue;
    }
    const r = await w.run(t.cmd, t.add(url)).catch((e: Error) => ({ code: 1, stdout: "", stderr: e.message }));
    const why = (r.stderr || r.stdout).replaceAll(url, "<address>").trim().split("\n")[0]?.slice(0, 200);
    lines.push(r.code === 0 ? { ok: true, line: `${t.name}: connected` } : { ok: false, line: `${t.name}: couldn't connect${why ? ` (${why})` : ""}` });
  }
  return lines;
}
