// Makes the code map site: one HTML file that opens with a double click and needs no internet.
//   graphify update .  &&  node docs/code-map/build.mjs [graph.json] [out.html]
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { addMissingKotlin, buildModel, slim } from "./model.js";

const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, "../..");
const graphFile = resolve(process.argv[2] ?? join(root, "graphify-out/graph.json"));
const out = resolve(process.argv[3] ?? join(root, "graphify-out/code-map.html"));
const read = (f) => readFileSync(join(here, f), "utf8");
const git = (...a) => execFileSync("git", a, { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 }).trim();

if (!existsSync(graphFile)) {
  console.error(`No map at ${graphFile}. Make it first, from the top folder of the project:\n  uv tool install graphifyy==0.9.133\n  graphify update .`);
  process.exit(1);
}
const raw = slim(JSON.parse(readFileSync(graphFile, "utf8")));

// Only files that git knows go into the page, never something private that happens to lie next to them.
const tracked = new Set(git("ls-files").split("\n"));
const sources = new Map();
for (const p of new Set(raw.nodes.map((n) => n.source_file))) {
  if (tracked.has(p) && existsSync(join(root, p)) && statSync(join(root, p)).size < 400_000) sources.set(p, readFileSync(join(root, p), "utf8").replaceAll("\r\n", "\n"));
}
const graph = addMissingKotlin({ ...raw, nodes: raw.nodes.filter((n) => !n.source_file || tracked.has(n.source_file)) }, sources);
const config = JSON.parse(read("areas.json"));
const model = buildModel(graph, config.areas);

const head = git("rev-parse", "HEAD");
if (raw.built_at_commit && raw.built_at_commit !== head) console.warn("The map is from an older commit. Run: graphify update .");
if (git("status", "--porcelain")) console.warn("There are changes that aren't committed. The links to GitHub may be a few lines off.");

const pack = (x) => gzipSync(JSON.stringify(x), { level: 9 }).toString("base64");
const font = (w) => readFileSync(join(root, `marketing/website/fonts/InterDisplay-${w}.woff2`)).toString("base64");
const put = { css: read("page.css").replace(/FONT\((\w+)\)/g, (_, w) => `url(data:font/woff2;base64,${font(w)})`), config: JSON.stringify({ ...config, made: new Date().toISOString() }).replaceAll("<", "\\u003c"), graph: pack(graph), sources: pack([...sources]), js: `${read("model.js").replace(/^export /gm, "")}\n${read("page.js")}` };
const page = read("page.html").replace(/\{\{(\w+)\}\}/g, (_, k) => put[k]);
writeFileSync(out, page);
console.log(`${out}\n${(page.length / 1e6).toFixed(1)} MB: ${model.files} files, ${model.items.length - model.files} parts, from commit ${(raw.built_at_commit ?? "?").slice(0, 7)}`);
