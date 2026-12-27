import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { addMissingKotlin, affected, brief, buildModel, byRef, find, guessAreas, layout, mentions, refOf, route, search, slim, span } from "./model.js";

const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, "../..");
const config = JSON.parse(readFileSync(join(here, "areas.json"), "utf8"));

const file = (path) => ({ id: path, label: path.split("/").pop(), file_type: "code", source_file: path, source_location: "L1" });
const part = (path, label, line) => ({ id: `${path}#${label}`, label, file_type: "code", source_file: path, source_location: `L${line}` });
const link = (source, target, relation, line = 1, more = {}) => ({ source, target, relation, confidence: "EXTRACTED", source_file: source.split("#")[0], source_location: `L${line}`, ...more });
const texts = new Map([
  ["app/Hub.kt", "package dev.app\n\nclass Hub {\n  fun send(x: String) {\n    link.push(x)\n  }\n\n  private suspend fun lostOne() {\n    push(1)\n  }\n}\n"],
  ["app/Screen.kt", "package dev.app\n\nfun Screen() {\n  Row { hub.send(it) }\n  lostOne()\n}\n"],
  ["net/link.ts", "// Sends it.\nexport function push(\n  text: string,\n) {\n  return text;\n}\n\nexport const other = 1;\n"],
  ["net/cards.kt", "class Row(val a: Int)\n"],
  ["net/link.test.ts", "import { push } from './link';\npush('a');\n"],
]);
const graph = () => ({
  built_at_commit: "abcdef1234567890",
  nodes: [...[...texts.keys()].map(file), part("app/Hub.kt", "Hub", 3), part("app/Hub.kt", ".send()", 4), part("app/Screen.kt", "Screen()", 3), part("net/link.ts", "push()", 2), part("net/cards.kt", "Row", 1), { id: "lib", label: "androidx", source_file: "", file_type: "concept", type: "external" }],
  links: [
    link("app/Hub.kt", "app/Hub.kt#Hub", "contains", 3), link("app/Hub.kt#Hub", "app/Hub.kt#.send()", "method", 4), link("app/Screen.kt", "app/Screen.kt#Screen()", "contains", 3), link("net/link.ts", "net/link.ts#push()", "contains", 2),
    link("app/Screen.kt#Screen()", "app/Hub.kt#.send()", "calls", 4),
    link("app/Hub.kt#.send()", "net/link.ts#push()", "calls", 5),
    link("net/link.test.ts", "net/link.ts#push()", "calls", 2),
    // Graphify's mistake: the Row of Jetpack Compose taken for ours.
    link("app/Screen.kt", "net/cards.kt#Row", "imports", 2, { metadata: { target_fqn: "androidx.compose.foundation.layout.Row" } }),
    link("app/Screen.kt#Screen()", "net/cards.kt#Row", "calls", 4),
    // And a guess between two apps that nothing else supports.
    link("net/cards.kt", "app/Screen.kt#Screen()", "calls", 1, { confidence: "INFERRED" }),
  ],
});
const areas = [{ id: "app", name: "App", step: 1, at: ["app/"] }, { id: "net", name: "Net", step: 2, at: ["net/"] }];
const model = () => buildModel(addMissingKotlin(slim(graph()), texts), areas);
const names = (m, l) => l.map((i) => m.items[i].name);

test("files, their parts and who uses whom", () => {
  const m = model();
  assert.equal(m.files, 5);
  const send = find(m, "app/Hub.kt", "send"), push = find(m, "net/link.ts", "push");
  assert.equal(m.items[send].name, "Hub.send()");
  assert.deepEqual(names(m, [...m.into[send].keys()]), ["Screen()"]);
  assert.deepEqual(m.into[push].get(send).lines, [5]);
  assert.equal(m.areas[m.items[m.byPath.get("net/link.ts")].area].name, "Net");
  assert.equal(m.items[m.byPath.get("net/link.test.ts")].test, true);
});

test("leaves out library names taken for ours, and lone guesses between apps", () => {
  const m = model();
  assert.equal(m.into[find(m, "net/cards.kt", "Row")].size, 0);
  assert.equal(m.into[find(m, "app/Screen.kt", "Screen")].size, 0);
  assert.equal(m.dropped, 3);
});

test("adds Kotlin functions that Graphify skipped, and finds their name in the text", () => {
  const m = model(), i = find(m, "app/Hub.kt", "lostOne");
  assert.equal(m.items[i].name, "Hub.lostOne()");
  assert.equal(m.items[i].line, 8);
  assert.equal(m.items[i].byText, true);
  assert.deepEqual(mentions(m, i, texts).map((l) => `${l.path}:${l.line}`), ["app/Screen.kt:5"]);
  assert.equal(m.items.filter((s) => s.short === "send").length, 1);
});

test("what a change could reach, and the way between two files", () => {
  const m = model(), at = (p) => m.byPath.get(p);
  assert.deepEqual(affected(m, find(m, "net/link.ts", "push")).map((h) => [m.items[h.i].name, h.depth]), [["Hub.send()", 1], ["link.test.ts", 1], ["Screen()", 2]]);
  assert.deepEqual(names(m, route(m, at("app/Screen.kt"), at("net/link.ts"))), ["Screen.kt", "Hub.kt", "link.ts"]);
  assert.equal(route(m, at("net/link.ts"), at("app/Screen.kt")), null);
});

test("a map made on Windows gives the same paths", () => {
  const g = graph(), back = (x) => ({ ...x, source_file: x.source_file.replaceAll("/", "\\") });
  const m = buildModel(addMissingKotlin(slim({ ...g, nodes: g.nodes.map(back), links: g.links.map(back) }), texts), areas);
  assert.deepEqual(m.items.map((s) => s.name), model().items.map((s) => s.name));
});

test("search takes a name or a question", () => {
  const m = model();
  assert.equal(m.items[search(m, "Hub.send()", texts).parts[0]].name, "Hub.send()");
  assert.equal(m.items[search(m, "where does it push the text?", texts).files[0]].path, "net/link.ts");
  assert.deepEqual(search(m, "zebra", texts).files, []);
  assert.deepEqual(search(m, "  ", texts).files, []);
});

test("a link to a part still works after its line moved", () => {
  const m = model(), i = find(m, "app/Hub.kt", "send");
  assert.equal(byRef(m, refOf(m, i)), i);
  assert.equal(byRef(m, "app/Hub.kt:90~send"), i);
  assert.equal(byRef(m, "app/Hub.kt"), m.byPath.get("app/Hub.kt"));
  assert.equal(byRef(m, "gone.kt:3~x"), -1);
});

test("the lines of a part, with its comment and to its end", () => {
  assert.deepEqual(span(texts.get("net/link.ts"), 2), [1, 6]);
  assert.deepEqual(span(texts.get("net/link.ts"), 8), [8, 8]);
  assert.deepEqual(span("# A\ntext\n## B\nmore\n# C\n", 1, true), [1, 4]);
});

test("the text for an AI has places, code and a warning", () => {
  const m = model(), t = brief(m, find(m, "net/link.ts", "push"), texts);
  assert.match(t, /push\(\) in net\/link\.ts:2/);
  assert.match(t, /export function push/);
  assert.match(t, /Hub\.send\(\) \(app\/Hub\.kt:4\), line 5/);
  assert.match(t, /Check it against the code/);
});

test("no circles overlap, in every shape of window", () => {
  const m = model();
  for (const o of [{}, { tall: true }, { square: true }]) {
    const { spots, discs, way } = layout(m, o);
    assert.equal(spots.size, m.files);
    assert.equal(way.length, 2);
    for (const l of [[...spots.values()], discs]) l.forEach((p, i) => { for (const q of l.slice(i + 1)) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > p.r + q.r); });
  }
});

test("opens any Graphify map, and says so when it isn't one", () => {
  const m = buildModel({ ...graph(), links: undefined, edges: graph().links });
  assert.deepEqual(m.areas.slice(0, -1).map((a) => a.name).sort(), ["app", "net"]);
  assert.throws(() => buildModel({ hello: 1 }), /isn't a graph\.json/);
  assert.deepEqual(guessAreas(["src/a/1", "src/a/2", "src/b/1", "x"]).map((a) => a.name), ["src/a", "src/b"]);
});

test("everything areas.json names is still there", () => {
  for (const p of [...config.areas.flatMap((a) => [...a.at, a.start]), ...config.tasks.flatMap((t) => t.at), ...config.tour.flatMap((t) => [...(t.via ?? []), t.at])]) assert.ok(existsSync(join(root, p)), `${p} is gone. Update docs/code-map/areas.json`);
  for (const t of config.tour) assert.match(readFileSync(join(root, t.at), "utf8"), new RegExp(`\\b${t.part}\\s*\\(`), `${t.part} is gone from ${t.at}. Update the tour in docs/code-map/areas.json`);
});

test("the page and the scripts can share one file", () => {
  const top = (s) => [...s.matchAll(/^(?:export )?(?:async )?(?:const|let|function) (\w+)/gm)].map((x) => x[1]);
  const all = [...top(readFileSync(join(here, "model.js"), "utf8")), ...top(readFileSync(join(here, "page.js"), "utf8"))];
  assert.deepEqual(all.filter((n, i) => all.indexOf(n) !== i), []);
});
