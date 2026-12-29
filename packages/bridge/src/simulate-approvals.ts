import type { DeviceClient } from "./device.js";
import type { ApprovalsState } from "./openclaw-approvals.js";

/** What agents want to do, for `opencoms simulate`: shows each request once, and answers with /allow and /deny. */
export class SimulatedApprovals {
  private state?: ApprovalsState;
  /** requests that were shown and not answered yet, oldest first */
  private open: string[] = [];

  constructor(private device: Pick<DeviceClient, "send">, private print: (line: string) => void) {}

  onState(s: ApprovalsState) {
    this.state = s;
    const waiting = s.items.filter((i) => i.state === "open");
    for (const id of this.open) {
      const i = s.items.find((x) => x.id === id);
      if (i?.state !== "open") this.print(`  request ${i ? `from ${i.agentName}: ${i.state}` : "is gone"}`);
    }
    this.open = this.open.filter((id) => waiting.some((i) => i.id === id));
    for (const i of waiting) {
      if (this.open.includes(i.id)) continue;
      this.open.push(i.id);
      this.print(`\n! ${i.agentName} asks: ${i.title}\n${(i.text ?? i.summary).replace(/^/gm, "    ")}\n  (answer with ${i.canAllow ? "/allow or " : ""}/deny${this.open.length > 1 ? "; the oldest request comes first" : ""})\n`);
    }
  }

  /** True if the line was an answer. */
  async command(line: string): Promise<boolean> {
    if (line !== "/allow" && line !== "/deny") return false;
    const item = this.state?.items.find((i) => i.id === this.open[0]);
    if (!item) this.print("  Nothing is waiting for your OK.");
    else await this.device.send("approvals.do", { session: this.state!.session, action: line === "/allow" ? "allow" : "deny", id: item.id, seen: item.seen });
    return true;
  }
}
