import { expect, it } from "vitest";
import { type ReachWorld, setReach } from "../src/reach.js";

const URL = "https://relay.example/mcp/p_1/secret";

function world(here: string[], fail: string[] = []) {
  const ran: string[] = [];
  const w: ReachWorld = {
    has: async (c) => here.includes(c),
    run: async (cmd, args) => {
      ran.push([cmd, ...args].join(" "));
      return args.includes("add") && fail.includes(cmd) ? { code: 1, stdout: "", stderr: `bad server ${URL}\nmore` } : { code: 0, stdout: "", stderr: "" };
    },
  };
  return { w, ran };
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
  expect(lines[1]).toEqual({ ok: false, line: "Codex and the ChatGPT desktop app: couldn't connect (bad server <address>)" });
  expect(JSON.stringify(lines)).not.toContain("secret");
});

it("takes it back, and leaves tools alone that aren't here", async () => {
  const { w, ran } = world(["grok"]);
  expect(await setReach(undefined, w)).toEqual([{ ok: true, line: "Grok Build: removed" }]);
  expect(ran).toEqual(["grok mcp remove opencoms"]);
  expect(await setReach(URL, world([]).w)).toEqual([]);
});
