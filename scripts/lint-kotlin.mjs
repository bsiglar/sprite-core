// Checks the Kotlin code with ktlint: `pnpm lint:kotlin`, and with --format it fixes what it can.
// The rules are in .editorconfig. Needs Java. Downloads ktlint once and runs only the exact file named here.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const VERSION = "1.8.0";
const SHA256 = "369ad2b789f95a011f807e1fcb690ccef80bd7cd014fd139e73ae82dcc0baeab";
// Google's copy of Maven Central first: Maven Central itself often refuses GitHub's machines (429, too many requests).
const URLS = ["https://maven-central.storage-download.googleapis.com/maven2", "https://repo1.maven.org/maven2"].map(
  (from) => `${from}/com/pinterest/ktlint/ktlint-cli/${VERSION}/ktlint-cli-${VERSION}-all.jar`,
);

const root = fileURLToPath(new URL("..", import.meta.url));
const dir = `${root}node_modules/.cache/ktlint`;
const jar = `${dir}/ktlint-${VERSION}.jar`;
const isRight = (bytes) => createHash("sha256").update(bytes).digest("hex") === SHA256;

if (!existsSync(jar) || !isRight(readFileSync(jar))) {
  console.log(`Downloading ktlint ${VERSION} (71 MB, once)...`);
  let r;
  for (let wait = 5; ; wait *= 3) {
    for (const url of URLS) {
      r = await fetch(url).catch((e) => ({ ok: false, status: e.message }));
      if (r.ok) break;
    }
    if (r.ok || wait > 60) break;
    await new Promise((done) => setTimeout(done, wait * 1000));
  }
  if (!r.ok) throw new Error(`Couldn't download ktlint: ${r.status}`);
  const bytes = Buffer.from(await r.arrayBuffer());
  if (!isRight(bytes)) throw new Error("The downloaded ktlint isn't the expected file, so it wasn't run.");
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${jar}.new`, bytes);
  renameSync(`${jar}.new`, jar);
}

const { status, error } = spawnSync("java", ["-jar", jar, "--relative", ...process.argv.slice(2), "apps/android/**/*.kt", "apps/android/**/*.kts"], { cwd: root, stdio: "inherit" });
if (error) throw new Error(`Couldn't start Java: ${error.message}`);
process.exit(status ?? 1);
