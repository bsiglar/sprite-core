// Turns a Graphify map (graph.json) into files, their parts and what uses what.
// No page and no Node in here: the site, the build and the tests all use it.

const USES = new Set(["calls", "indirect_call", "references", "inherits", "extends", "implements", "imports", "imports_from", "dynamic_import", "re_exports", "dispatches_to", "invokes", "defines"]);
const HOLDS = new Set(["contains", "method", "case_of", "declares"]);
const line = (n) => Number(/^L(\d+)/.exec(n.source_location ?? "")?.[1] ?? 1);
const base = (p) => p.slice(p.lastIndexOf("/") + 1);

export const isTest = (p) => /(^|\/)(tests?|__tests__|\w*Tests)\/|[._-](test|spec)\.\w+$/.test(p);
export const isWords = (p) => /\.(md|mdx|txt|rst|json|ya?ml|toml)$/i.test(p);

/** Only what the site needs, so the page stays small. The result is still a graph.json that Graphify would recognize. */
export function slim(graph) {
  if (!Array.isArray(graph?.nodes) || !Array.isArray(graph.links ?? graph.edges)) throw new Error("This isn't a graph.json made by Graphify.");
  const slash = (p) => (typeof p === "string" ? p.replaceAll("\\", "/") : p);
  const keep = ({ id, label, file_type, source_file, source_location, metadata, partial_extraction, type }) => {
    const meta = metadata?.signature ? { signature: metadata.signature } : undefined;
    return { id, label, file_type, source_file: slash(source_file), source_location, metadata: meta, partial_extraction, type };
  };
  const link = ({ source, target, relation, confidence, source_file, source_location, also_seen, metadata }) => ({
    source, target, relation, source_file: slash(source_file), source_location,
    confidence: confidence === "EXTRACTED" ? undefined : confidence,
    also_seen: also_seen?.map((a) => ({ source_location: a.source_location })),
    metadata: metadata?.target_fqn ? { target_fqn: metadata.target_fqn } : undefined,
  });
  return { built_at_commit: graph.built_at_commit, nodes: graph.nodes.map(keep), links: (graph.links ?? graph.edges).map(link) };
}

/**
 * Graphify reads some Kotlin files only partly, and then leaves out what it didn't understand. This finds the missing
 * functions and classes by their first line. What they use stays unknown, so the site marks them.
 */
export function addMissingKotlin(graph, sources) {
  const has = new Set(graph.nodes.map((n) => `${n.source_file}:${line(n)}`)), names = new Set(graph.nodes.map((n) => `${n.source_file}:${String(n.label).replace(/^\./, "").replace(/\(\)$/, "")}`));
  const nodes = [], links = [];
  const start = /^(\s*)(?:@\w+(?:\([^)]*\))?\s+)*(?:(?:private|internal|override|suspend|inline|open|abstract|data|sealed|enum|protected|public|operator|companion|tailrec|infix)\s+)*(?:fun\s+(?:<[^>]*>\s*)?(?:[\w<>?.*, ]+\.)?(\w+)\s*\(|(?:class|object|interface)\s+(\w+))/;
  for (const [path, text] of sources) {
    if (!/\.kts?$/.test(path)) continue;
    const open = [];
    text.split("\n").forEach((t, k) => {
      const [, pad, fn, type] = start.exec(t) ?? [];
      if (pad === undefined) return;
      while (open.length && open.at(-1).deep >= pad.length) open.pop();
      const name = fn ?? type, known = names.has(`${path}:${name}`) || has.has(`${path}:${k + 1}`);
      const up = open.at(-1);
      if (type) open.push({ deep: pad.length, id: known ? graph.nodes.find((n) => n.source_file === path && n.label === name)?.id : `text:${path}:${k + 1}` });
      if (known) return;
      const id = `text:${path}:${k + 1}`;
      nodes.push({ id, label: `${up && fn ? "." : ""}${name}${fn ? "()" : ""}`, file_type: "code", source_file: path, source_location: `L${k + 1}`, by_text: true });
      if (up?.id) links.push({ source: up.id, target: id, relation: "contains", source_file: path, source_location: `L${k + 1}` });
    });
  }
  return { ...graph, nodes: [...graph.nodes, ...nodes], links: [...(graph.links ?? graph.edges), ...links] };
}

/** Other lines where the name of a part stands, for what Graphify didn't connect. */
export function mentions(m, i, sources, max = 20) {
  const s = m.items[i];
  if (s.file || !/^\w{4,}$/.test(s.short)) return [];
  const word = new RegExp(`\\b${s.short}\\b`), known = new Set([`${s.path}:${s.line}`]);
  for (const [a, e] of m.into[i]) for (const l of e.lines) known.add(`${m.items[a].path}:${l}`);
  const found = [];
  for (const [path, text] of sources) {
    if (!text.includes(s.short)) continue;
    text.split("\n").forEach((t, k) => { if (word.test(t) && !known.has(`${path}:${k + 1}`) && !/^\s*(import|\/\/|\*)/.test(t)) found.push({ path, line: k + 1, text: t.trim() }); });
  }
  const near = (p) => (p === s.path ? 0 : p.startsWith(s.path.slice(0, s.path.lastIndexOf("/"))) ? 1 : 2);
  return found.sort((a, b) => near(a.path) - near(b.path)).slice(0, max);
}

/**
 * items: files first ({file:true, path, area, test, words, size, kids}), then their parts ({name, short, file, line, up, kids}).
 * out[i] / into[i]: Map(other item -> {lines, guess}), what item i uses / what uses it.
 */
export function buildModel(graph, areas = []) {
  const links = graph?.links ?? graph?.edges;
  if (!Array.isArray(graph?.nodes) || !Array.isArray(links)) throw new Error("This isn't a graph.json made by Graphify.");
  const items = [], at = new Map(), files = new Map();
  const real = graph.nodes.filter((n) => n?.source_file && typeof n.source_file === "string" && n.type !== "external" && n.type !== "module");
  const holders = new Set(links.filter((l) => HOLDS.has(l.relation)).map((l) => l.source));

  for (const n of real) {
    const path = n.source_file.replaceAll("\\", "/");
    let f = files.get(path);
    if (!f) {
      f = { file: true, i: 0, path, name: base(path), test: isTest(path), words: isWords(path), size: 1, kids: [], line: 1 };
      files.set(path, f);
    }
    f.size = Math.max(f.size, line(n));
    if (n.partial_extraction) f.partial = true;
  }
  for (const f of [...files.values()].sort((a, b) => (a.path < b.path ? -1 : 1))) f.i = items.push(f) - 1;
  // "index.ts" says nothing when there are five of them, so those get their folder too.
  const same = new Map();
  for (const p of files.keys()) same.set(base(p), (same.get(base(p)) ?? 0) + 1);
  for (const f of files.values()) {
    const dirs = f.path.split("/").slice(0, -1).filter((d) => !["src", "main", "test", "kotlin", "tests"].includes(d));
    f.title = same.get(f.name) > 1 && dirs.length ? `${dirs.at(-1)}/${f.name}` : f.name;
  }
  const own = new Set();
  for (const n of real) {
    const path = n.source_file.replaceAll("\\", "/"), label = String(n.label ?? n.id);
    const f = files.get(path);
    const isFile = line(n) === 1 && base(label) === base(path) && !own.has(path) && (holders.has(n.id) || n.id.endsWith("__entry") === false);
    if (isFile) own.add(path);
    if (isFile || n.id.endsWith("__entry")) at.set(n.id, f.i);
    else if (n.file_type === "code" || n.file_type === "document" || n.file_type === undefined) {
      const s = { i: items.length, name: label, short: label.replace(/^\./, "").replace(/\(\)$/, ""), path, home: f.i, line: line(n), up: f.i, kids: [], fn: label.endsWith("()"), sig: n.metadata?.signature, byText: n.by_text };
      items.push(s);
      at.set(n.id, s.i);
    }
  }

  // What a file brings in from outside the project. Graphify sometimes mistakes that for one of ours with the same name.
  const outside = new Map();
  const dirs = [...new Set([...files.keys()].map((p) => `/${p.slice(0, Math.max(0, p.lastIndexOf("/")))}`))];
  const ours = new Map();
  for (const l of links) {
    const fqn = l.metadata?.target_fqn;
    if (!fqn) continue;
    const pkg = fqn.split(".").slice(0, -1).filter((w) => !/^[A-Z]/.test(w)).join("/");
    if (!ours.has(pkg)) ours.set(pkg, !pkg || dirs.some((d) => d.endsWith(`/${pkg}`)));
    if (ours.get(pkg)) continue;
    if (!outside.has(l.source_file)) outside.set(l.source_file, new Set());
    outside.get(l.source_file).add(fqn.slice(fqn.lastIndexOf(".") + 1));
  }

  for (const l of links) {
    if (!HOLDS.has(l.relation)) continue;
    const a = at.get(l.source), b = at.get(l.target);
    if (a === undefined || b === undefined || a === b || items[b].file) continue;
    if (items[a].file ? items[b].home === a : items[a].home === items[b].home && !within(items, a, b)) if (items[b].up === items[b].home) items[b].up = a;
  }
  for (const s of items) if (!s.file) {
    items[s.up].kids.push(s.i);
    if (s.name.startsWith(".") && !items[s.up].file) s.name = items[s.up].short + s.name;
    else if (s.name.startsWith(".")) s.name = s.name.slice(1);
  }
  for (const s of items) s.kids.sort((a, b) => items[a].line - items[b].line);

  const named = areas.length ? areas : guessAreas([...files.keys()]);
  const list = [...named.map((a) => ({ ...a, files: [] })), { id: "other", name: "Everything else", at: [""], files: [], extra: areas.length > 0 }];
  for (const f of files.values()) {
    let best = list.length - 1, len = 0;
    list.forEach((a, k) => { for (const p of a.at) if (p.length > len && (p === f.path || (p.endsWith("/") && f.path.startsWith(p)))) { best = k; len = p.length; } });
    f.area = best;
    list[best].files.push(f.i);
  }

  const sure = new Set(links.filter((l) => USES.has(l.relation) && (l.confidence ?? "EXTRACTED") === "EXTRACTED" && at.has(l.source) && at.has(l.target)).map((l) => `${homeOf(items, at.get(l.source))} ${homeOf(items, at.get(l.target))}`));
  const out = items.map(() => new Map()), into = items.map(() => new Map());
  let dropped = 0;
  for (const l of links) {
    if (!USES.has(l.relation)) continue;
    const a = at.get(l.source), b = at.get(l.target);
    if (a === undefined || b === undefined || a === b) continue;
    if (!items[b].file && items[b].home !== homeOf(items, a) && outside.get(l.source_file)?.has(items[b].short)) {
      dropped++;
      continue;
    }
    // A guess from the name alone, between two apps where nothing else connects those files, is nearly always wrong.
    const x = homeOf(items, a), y = homeOf(items, b);
    if ((l.confidence ?? "EXTRACTED") !== "EXTRACTED" && items[x].area !== items[y].area && !sure.has(`${x} ${y}`)) {
      dropped++;
      continue;
    }
    const lines = [l, ...(l.also_seen ?? [])].map(line);
    for (const [m, k] of [[out[a], b], [into[b], a]]) {
      const e = m.get(k) ?? { lines: [], guess: true, imports: true };
      e.lines = [...new Set([...e.lines, ...lines])].sort((p, q) => p - q);
      e.guess &&= l.confidence !== undefined && l.confidence !== "EXTRACTED";
      e.imports &&= /import|export/.test(l.relation);
      m.set(k, e);
    }
  }

  // The same between whole files.
  const n = files.size;
  const fileOut = Array.from({ length: n }, () => new Map()), fileInto = Array.from({ length: n }, () => new Map());
  out.forEach((m, a) => {
    const from = homeOf(items, a);
    for (const [b, e] of m) {
      const to = homeOf(items, b);
      if (from === to) continue;
      for (const [map, key] of [[fileOut[from], to], [fileInto[to], from]]) map.set(key, [...(map.get(key) ?? []), { a, b, line: e.lines[0], guess: e.guess }]);
    }
  });

  const byPath = new Map([...files].map(([p, f]) => [p, f.i]));
  return { items, files: n, out, into, fileOut, fileInto, areas: list, byPath, dropped, commit: String(graph.built_at_commit ?? "") };
}

const homeOf = (items, i) => (items[i].file ? i : items[i].home);
function within(items, a, b) {
  for (let i = a, n = 0; !items[i].file && n < 50; i = items[i].up, n++) if (i === b) return true;
  return false;
}

/** For a project without a list of areas: one for each folder, going a level deeper where nearly everything is in one. */
export function guessAreas(paths) {
  const split = (prefix, depth) => {
    const dirs = new Map();
    for (const p of paths) if (p.startsWith(prefix)) {
      const k = p.indexOf("/", prefix.length);
      if (k > 0) dirs.set(p.slice(0, k + 1), (dirs.get(p.slice(0, k + 1)) ?? 0) + 1);
    }
    return [...dirs].flatMap(([d, n]) => (depth < 5 && n > paths.length / 3 && split(d, depth + 1).length > 1 ? split(d, depth + 1) : [d]));
  };
  return split("", 0).slice(0, 40).map((d) => ({ id: d, name: d.slice(0, -1), at: [d] }));
}

/** "path:line~name" for a part, the path for a file. Stays right as long as the line does. */
export const refOf = (m, i) => (m.items[i].file ? m.items[i].path : `${m.items[i].path}:${m.items[i].line}~${m.items[i].short}`);
export function byRef(m, ref) {
  if (m.byPath.has(ref)) return m.byPath.get(ref);
  const [, path, at, name] = /^(.*?):(\d+)(?:~(.*))?$/.exec(ref) ?? [];
  const f = m.byPath.get(path);
  if (f === undefined) return -1;
  const mine = m.items.filter((s) => s.home === f && (!name || s.short === name));
  mine.sort((a, b) => Math.abs(a.line - at) - Math.abs(b.line - at));
  return mine[0]?.i ?? f;
}
export const find = (m, path, short) => m.items.find((s) => !s.file && s.path === path && s.short === short)?.i ?? -1;

/** Everything that may notice a change to item i: [{i, depth}], nearest first. A file stands for all its parts. */
export function affected(m, i, depth = 3) {
  const seen = new Map([[i, 0]]);
  let ring = m.items[i].file ? [i, ...m.items.filter((s) => s.home === i).map((s) => s.i)] : [i, ...partsOf(m, i)];
  for (const r of ring) seen.set(r, 0);
  for (let d = 1; d <= depth; d++) {
    const next = [];
    for (const r of ring) for (const [a] of m.into[r]) if (!seen.has(a)) { seen.set(a, d); next.push(a); }
    ring = next;
  }
  return [...seen].filter(([, d]) => d).map(([k, d]) => ({ i: k, depth: d }));
}
export function partsOf(m, i) {
  const all = [];
  const go = (k) => { for (const c of m.items[k].kids) { all.push(c); go(c); } };
  go(i);
  return all;
}

/** The shortest way from one file to another over what uses what: [file, ...], or null. */
export function route(m, a, b) {
  const from = new Map([[a, -1]]);
  for (let ring = [a]; ring.length && !from.has(b); ) {
    const next = [];
    for (const r of ring) for (const t of m.fileOut[r].keys()) if (!from.has(t)) { from.set(t, r); next.push(t); }
    ring = next;
  }
  if (!from.has(b)) return null;
  const way = [];
  for (let k = b; k !== -1; k = from.get(k)) way.unshift(k);
  return way;
}

const SKIP = new Set("a an and are as at be by can change code do does file files find for from get gets go goes happens has have how i in into is it its me my of on or out show tell that the their them then there this to up used uses using want was we what when where which who why will with work works you your".split(" "));
export const splitName = (s) => s.replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/([A-Z])([A-Z][a-z])/g, "$1 $2").toLowerCase().split(/[^a-z\d]+/).filter(Boolean);
const stem = (w) => (w.length > 5 ? w.replace(/(ings?|ed|es|s)$/, "") : w.length > 3 ? w.replace(/s$/, "") : w);

/** A name or a question in plain words -> {files, parts, lines, words}. sources: Map(path -> text), may be empty. */
export function search(m, question, sources = new Map(), max = 12) {
  const q = question.trim().toLowerCase().replace(/^\./, "").replace(/\(\)$/, "");
  const asked = splitName(question);
  const kept = asked.filter((w) => !SKIP.has(w));
  const words = [...new Set((kept.length ? kept : asked).map(stem))].filter((w) => w.length > 1);
  if (!q || !words.length) return { files: [], parts: [], lines: [], words: [] };
  m.words ??= m.items.map((s) => ({ name: [...new Set(splitName(s.file ? s.name.replace(/\.\w+$/, "") : s.name))], path: splitName(s.path) }));
  m.lower ??= new Map([...sources].map(([p, t]) => [p, t.toLowerCase()]));

  const hits = words.map((w) => m.words.reduce((n, x) => n + (x.name.some((y) => y.startsWith(w)) ? 1 : 0), 0));
  const worth = hits.map((n) => Math.log(1 + m.items.length / (1 + n)));
  // How often each word stands in each file.
  const inText = new Map();
  for (const [p, t] of m.lower) inText.set(p, words.map((w) => { let n = 0; for (let k = t.indexOf(w); k >= 0 && n < 40; k = t.indexOf(w, k + w.length)) n++; return n; }));
  const textWorth = words.map((_, k) => Math.log(1 + inText.size / (1 + [...inText.values()].filter((c) => c[k]).length)));

  const scored = m.items.map((s, i) => {
    const x = m.words[i], plain = s.file ? s.name.toLowerCase() : s.short.toLowerCase();
    let score = 0, met = 0;
    words.forEach((w, k) => {
      const hit = x.name.includes(w) ? 1 : x.name.some((y) => y.startsWith(w)) ? 0.8 : x.path.some((y) => y.startsWith(w)) ? 0.25 : 0;
      if (hit >= 0.8) met++;
      score += hit * worth[k];
    });
    const text = inText.get(s.path);
    if (text) text.forEach((n, k) => { score += Math.log2(1 + n) * textWorth[k] * (s.file ? 0.5 : 0.12); });
    score *= 0.4 + (0.6 * met) / words.length + (text ? 0.4 * (text.filter(Boolean).length / words.length) : 0);
    if (!met && !s.file) score = 0;
    if (plain === q || s.path.toLowerCase() === q || s.name.toLowerCase() === q) score += 1000;
    else if (q.length > 2 && plain.startsWith(q)) score += 60;
    else if (q.length > 2 && s.path.toLowerCase().endsWith(q)) score += 80;
    if (s.test) score *= 0.5;
    if (!s.file && isTest(s.path)) score *= 0.4;
    if (m.areas[m.items[homeOf(m.items, i)].area].extra) score *= 0.5;
    return { i, score: score + Math.min(m.into[i].size, 30) * 0.01 * Math.sign(score) };
  }).filter((s) => s.score > 0.5).sort((a, b) => b.score - a.score);

  const order = scored.filter((s) => m.items[s.i].file).map((s) => m.items[s.i].path);
  const lines = [];
  for (const p of order.slice(0, 80)) {
    if (!sources.has(p) || lines.length >= max * 4) continue;
    sources.get(p).split("\n").forEach((t, k) => {
      const low = t.toLowerCase(), n = low.includes(q) ? words.length + 1 : words.filter((w) => low.includes(w)).length;
      if (n && n >= Math.min(2, words.length)) lines.push({ path: p, line: k + 1, text: t.trim(), n });
    });
  }
  lines.sort((a, b) => b.n - a.n);
  const few = new Map();
  const shown = lines.filter((l) => { few.set(l.path, (few.get(l.path) ?? 0) + 1); return few.get(l.path) <= 3; }).slice(0, max);
  return { words, lines: shown, files: scored.filter((s) => m.items[s.i].file).slice(0, max).map((s) => s.i), parts: scored.filter((s) => !m.items[s.i].file).slice(0, max).map((s) => s.i) };
}

/** The lines that belong to a part: its comment, and down to where it ends. [first, last], from 1. */
export function span(text, from, words = false) {
  const t = text.split("\n");
  let a = Math.min(from, t.length) - 1, b = a;
  if (words) {
    const level = /^#+/.exec(t[a])?.[0].length ?? 7;
    while (b + 1 < t.length && !((/^#+(?= )/.exec(t[b + 1])?.[0].length ?? 9) <= level)) b++;
    return [a + 1, b + 1];
  }
  const deep = (s) => /^\s*/.exec(s)[0].length, edge = deep(t[a]);
  for (let k = a + 1; k < t.length; k++) {
    if (!t[k].trim()) continue;
    if (deep(t[k]) > edge) { b = k; continue; }
    if (!/^\s*[)}\]]/.test(t[k])) break;
    b = k;
    if (!/[{([=,]\s*$|=>\s*$/.test(t[k])) break;
  }
  while (a > 0 && /^\s*(\/\/|\/\*|\*|@|#(?!!))/.test(t[a - 1])) a--;
  return [a + 1, b + 1];
}

/** What an AI needs to know about one place, short, with file and line so it can open them. */
export function brief(m, i, sources = new Map()) {
  const s = m.items[i], rows = [];
  const say = (k, e) => `- ${m.items[k].file ? m.items[k].path : `${m.items[k].name} (${m.items[k].path}:${m.items[k].line})`}${e?.guess ? " [a guess by Graphify]" : ""}`;
  const block = (title, l, n = 25) => { if (l.length) rows.push("", `${title} (${l.length}):`, ...l.slice(0, n), ...(l.length > n ? [`- and ${l.length - n} more`] : [])); };
  rows.push(s.file ? `File: ${s.path}` : `${s.name} in ${s.path}:${s.line}`);
  if (m.commit) rows.push(`Commit: ${m.commit.slice(0, 12)}`);
  if (m.items[homeOf(m.items, i)].partial) rows.push("Graphify could read this file only partly. Search it as text too.");
  if (s.file) {
    block("Parts", partsOf(m, i).map((k) => `- ${m.items[k].name}, line ${m.items[k].line}`), 60);
    block("Uses these files", [...m.fileOut[i].keys()].map((k) => say(k)));
    block("Used by these files", [...m.fileInto[i].keys()].map((k) => say(k)));
  } else {
    if (sources.has(s.path)) {
      const [a, b] = span(sources.get(s.path), s.line, m.items[s.home].words);
      rows.push("", "```", ...sources.get(s.path).split("\n").slice(a - 1, Math.min(b, a + 59)), "```", ...(b > a + 59 ? [`(cut, it goes on to line ${b})`] : []));
    }
    block("Used by", [...m.into[i]].map(([k, e]) => `${say(k, e)}, line ${e.lines.join(", ")}`));
    block("Uses", [...m.out[i]].map(([k, e]) => say(k, e)));
  }
  rows.push("", "From the code map (Graphify). Check it against the code before you change anything.");
  return rows.join("\n");
}

// Drawing the map: every file a circle, every area a round face with its files inside.

/** Puts circles {r} close to a point without overlap. Fixed ones have x and y already. */
export function pack(circles, fixed = [], cx = 0, cy = 0, stretch = 1) {
  const placed = [...fixed];
  for (const c of circles) {
    let best = null;
    const free = (x, y) => placed.every((p) => (p.x - x) ** 2 + (p.y - y) ** 2 >= (p.r + c.r) ** 2 - 1e-6);
    const attempt = (x, y) => {
      const d = ((x - cx) / stretch) ** 2 + (y - cy) ** 2;
      if ((!best || d < best.d - 1e-9) && free(x, y)) best = { x, y, d };
    };
    attempt(cx, cy);
    if (!best) {
      for (const p of placed) for (let k = 0; k < 6; k++) attempt(p.x + (p.r + c.r + 1e-6) * Math.cos((k * Math.PI) / 3), p.y + (p.r + c.r + 1e-6) * Math.sin((k * Math.PI) / 3));
      for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
        const p = placed[i], q = placed[j], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy), a = p.r + c.r, b = q.r + c.r;
        if (d > a + b || d < 1e-6) continue;
        const u = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - u * u));
        const mx = p.x + (dx * u) / d, my = p.y + (dy * u) / d;
        attempt(mx - (dy * h) / d, my + (dx * h) / d);
        attempt(mx + (dy * h) / d, my - (dx * h) / d);
      }
    }
    Object.assign(c, { x: best.x, y: best.y });
    placed.push(c);
  }
  return circles;
}

/** Where everything goes. tall: for a phone held upright. extra: also the areas marked extra. */
export function layout(m, { tall = false, extra = false, square = false } = {}) {
  const spots = new Map();
  const discs = m.areas.map((a, k) => ({ k, a })).filter(({ a }) => a.files.length && (extra || !a.extra)).map(({ k, a }) => {
    const radius = (i) => Math.max(5, Math.sqrt(m.items[i].size) * 0.95);
    const mine = a.files.map((i) => ({ i, r: radius(i) + 1.6 }));
    const code = (c) => (m.items[c.i].test ? 2 : m.items[c.i].words ? 1 : 0);
    mine.sort((p, q) => code(p) - code(q) || q.r - p.r);
    pack(mine);
    const r = Math.max(24, ...mine.map((c) => Math.hypot(c.x, c.y) + c.r)) + 12;
    return { k, r, mine };
  });
  const gap = 34, way = discs.filter((d) => m.areas[d.k].step).sort((p, q) => m.areas[p.k].step - m.areas[q.k].step);
  let pos = 0;
  // The ones on the way of a message stand in a row, a little up and down, or more so when there's height to fill.
  const swing = way.length > 1 ? (square ? 135 : 40) : 0;
  way.forEach((d, n) => {
    if (n) pos += Math.sqrt(Math.max(0, (way[n - 1].r + d.r + gap * 2) ** 2 - (2 * swing) ** 2));
    const off = n % 2 ? swing : -swing;
    d.x = tall ? off : pos;
    d.y = tall ? pos : off;
  });
  const mid = pos / 2, wide = (d) => ({ d, r: d.r + gap, x: d.x, y: d.y });
  const rest = discs.filter((d) => d.x === undefined).sort((p, q) => q.r - p.r).map(wide);
  pack(rest, way.map(wide), tall ? 0 : mid, tall ? mid : 0, tall ? 0.6 : square ? 1.15 : 1.5);
  for (const c of rest) Object.assign(c.d, { x: c.x, y: c.y });
  for (const d of discs) for (const c of d.mine) spots.set(c.i, { x: d.x + c.x, y: d.y + c.y, r: c.r - 1.6 });
  const box = discs.length ? [Math.min(...discs.map((d) => d.x - d.r)), Math.min(...discs.map((d) => d.y - d.r - 26)), Math.max(...discs.map((d) => d.x + d.r)), Math.max(...discs.map((d) => d.y + d.r))] : [0, 0, 1, 1];
  return { spots, discs: discs.map(({ k, x, y, r }) => ({ k, x, y, r })), way: way.map(({ k, x, y, r }) => ({ k, x, y, r })), box };
}
