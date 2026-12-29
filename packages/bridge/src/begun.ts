import { existsSync, readFileSync } from "node:fs";
import { writeWhole } from "./config.js";

/** The relay sends a message again for 7 days until this computer is done with it. */
const KEEP_MS = 8 * 24 * 60 * 60_000;

/**
 * Which messages an agent was already given, by id only. The relay sends an
 * unanswered one again after a restart, and an agent that acts by itself would
 * do it twice, or long after the person gave up on it.
 */
export class Begun {
  private ids = new Map<string, { at: number; done?: true }>();

  constructor(private file?: string, private log: (m: string) => void = () => {}) {
    if (!file || !existsSync(file)) return;
    try {
      this.ids = new Map(Object.entries(JSON.parse(readFileSync(file, "utf8"))));
    } catch (e) {
      log(`couldn't read ${file}: ${(e as Error).message}`);
    }
  }

  /** What is known about it. If that is nothing, it counts as begun from now on. */
  begin(id: string): "new" | "cut short" | "done" {
    const was = this.ids.get(id);
    if (was) return was.done ? "done" : "cut short";
    this.set(id);
    return "new";
  }

  /** The person has an answer. */
  finish(id: string) {
    this.set(id, true);
  }

  private set(id: string, done?: true) {
    this.ids.set(id, { at: Date.now(), ...(done ? { done } : {}) });
    for (const [k, x] of this.ids) if (Date.now() - x.at > KEEP_MS) this.ids.delete(k);
    if (!this.file) return;
    try {
      writeWhole(this.file, JSON.stringify(Object.fromEntries(this.ids)));
    } catch (e) {
      this.log(`couldn't save ${this.file}: ${(e as Error).message}`);
    }
  }
}
