import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync } from "node:fs";
import { join } from "node:path";
import { configDir } from "./config.js";

const MOST = 1_000_000;
const GONE = "[removed]";

export const logPath = () => join(configDir(), "logs", "computer.log");
const olderPath = () => `${logPath()}.1`;

const SECRETS = [
  /opencoms:\/\/\S+/g,
  /(?<=\/mcp\/)\S+/g,
  /(?<=\bbearer )\S+/gi,
  /(?<=(?:token|key|secret|password|authorization)["']?[=:] ?["']?)[^\s"'&,}]{6,}/gi,
  /\b(?:sk|xai|gsk|AIza)[-_]?[\w-]{16,}/g,
  // Long and with a few digits in it: a key, whoever's it is.
  /(?<![\w-])(?=(?:[A-Za-z_-]*\d){3})[\w-]{32,}/g,
  /[\w.+-]+@[\w-]+\.[\w.-]+/g,
];

/** Takes out what must not be handed on with the log, whatever an error message happened to quote. The phone does the same (LogBook.kt). */
export const scrub = (text: string) => SECRETS.reduce((t, r) => t.replace(r, GONE), text);

const two = (n: number) => String(n).padStart(2, "0");
/** As in the phone's log, so the two can be read side by side. */
const stamp = (d: Date) =>
  `${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}.${String(d.getMilliseconds()).padStart(3, "0")}`;

/** Adds to the log on this computer: two files of at most 1 MB. Never what was said. A full disk only means a gap. */
export function keepLine(text: string, most = MOST) {
  try {
    mkdirSync(join(configDir(), "logs"), { recursive: true, mode: 0o700 });
    if (existsSync(logPath()) && statSync(logPath()).size >= most) renameSync(logPath(), olderPath());
    appendFileSync(logPath(), `${stamp(new Date())}  computer  ${scrub(text.slice(0, 8000)).replaceAll("\n", "\n\t")}\n`, { mode: 0o600 });
  } catch {}
}

export const readLog = () => [olderPath(), logPath()].map((p) => (existsSync(p) ? readFileSync(p, "utf8") : "")).join("");
