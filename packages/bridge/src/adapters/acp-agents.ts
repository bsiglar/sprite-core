import JSON5 from "json5";
import { AcpTalker, type AcpAgent } from "./acp.js";
import type { CliOptions } from "./claude-code.js";
import { onPath } from "./spawn.js";
import type { Adapter, AgentMode, AgentTurn } from "./types.js";

/** What differs between the coding agents that OpenComs only talks to through the Agent Client Protocol. */
interface Spec {
  id: string;
  name: string;
  bin: string;
  args: string[];
  modes: AcpAgent["modeOption"];
  mustSetMode?: true;
  env?: () => Record<string, string>;
  /** the command that signs it in, on the computer */
  signIn: string;
}

type Options = CliOptions & { idleMs?: number };

class AcpAdapter implements Adapter {
  id: string;
  kind: string;
  name: string;
  characterId: string;
  vendor: string;
  auth = "subscription" as const;
  readonly sessions = new Map<string, string>();
  askFirst?: Adapter["askFirst"];
  mode?: Adapter["mode"];
  onModeRefused?: Adapter["onModeRefused"];
  private talker?: AcpTalker;

  constructor(private spec: Spec, private o: Options = {}) {
    this.id = this.kind = this.characterId = this.vendor = spec.id;
    this.name = spec.name;
  }

  offers(): AgentMode[] {
    return (["ask", "auto", "full"] as const).filter((m) => this.spec.modes.values[m] !== undefined);
  }

  available() {
    return onPath(this.o.bin ?? this.spec.bin);
  }

  close() {
    this.talker?.close();
    this.talker = undefined;
  }

  async send(turn: AgentTurn, onStatus: Parameters<Adapter["send"]>[1]): Promise<string> {
    onStatus({ state: "thinking" });
    const { spec, o } = this;
    this.talker ??= new AcpTalker({
      name: spec.name, bin: o.bin ?? spec.bin, args: spec.args, cwd: o.cwd, timeoutMs: o.timeoutMs, idleMs: o.idleMs,
      env: spec.env?.(), modeOption: spec.modes, mustSetMode: spec.mustSetMode, retryMs: 0,
    }, this);
    const said = await this.talker.send(turn, turn.system, onStatus);
    if (said !== undefined) return said;
    const why = this.talker.why ?? "no reason given";
    if (/auth(entication)?[ _]required|not (logged|signed) in/i.test(why)) throw new Error(`${spec.name} is not signed in. On the computer, run: ${spec.signIn}`);
    throw new Error(`${spec.name} failed: ${why.slice(0, 300)}`);
  }
}

/** Looking around is free, except for files that usually hold keys. All else goes to the person. */
const OPENCODE_ASKS = {
  "*": "ask",
  read: { "*": "allow", "*.env": "ask", "*.env.*": "ask", "*.env.example": "allow" },
  glob: "allow", grep: "allow", list: "allow", todowrite: "allow", todoread: "allow", skill: "allow",
  // Its helpers have rules of their own, which may be freer.
  task: "deny",
};

/**
 * OpenCode does everything without asking unless its settings say otherwise,
 * and those can be set in several files, for each of its agents. So OpenComs
 * brings two agents of its own, for its own process only, and checks that the
 * right one is in use before each message.
 */
export function openCodeConfig(own = process.env.OPENCODE_CONFIG_CONTENT): string {
  let theirs: Record<string, any> = {};
  try {
    const c = own ? JSON5.parse(own) : {};
    if (c && typeof c === "object") theirs = c;
  } catch {
    // OpenCode couldn't read it either
  }
  const agent = (description: string, permission: object) => ({ description, mode: "primary", permission });
  return JSON.stringify({
    ...theirs,
    default_agent: "opencoms",
    agent: { ...theirs.agent, opencoms: agent("Asks on your phone first", OPENCODE_ASKS), "opencoms-full": agent("Never asks", { "*": "allow" }) },
  });
}

/** OpenCode (`opencode acp`), with whichever AI the person set up in it. */
export class OpenCodeAdapter extends AcpAdapter {
  constructor(o: Options = {}) {
    super({
      id: "opencode", name: "OpenCode", bin: "opencode", args: ["acp"], signIn: "opencode auth login",
      modes: { id: "mode", values: { ask: "opencoms", full: "opencoms-full" } }, mustSetMode: true,
      env: () => ({ OPENCODE_CONFIG_CONTENT: openCodeConfig() }),
    }, o);
  }
}

/** Kimi Code (`kimi acp`), signed in with the person's own Kimi account. Its names for the modes are Default, YOLO and Auto. */
export class KimiCodeAdapter extends AcpAdapter {
  constructor(o: Options = {}) {
    super({
      id: "kimi", name: "Kimi Code", bin: "kimi", args: ["acp"], signIn: "kimi login",
      modes: { id: "mode", values: { ask: "default", auto: "yolo", full: "auto" } }, mustSetMode: true,
    }, o);
  }
}
