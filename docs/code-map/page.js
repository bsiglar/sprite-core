const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
  return e;
};
const unpack = async (id) => {
  const bytes = Uint8Array.from(atob($(id).textContent.trim()), (c) => c.charCodeAt(0));
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).json();
};
const config = JSON.parse($("#config").textContent);
const plural = (n, one, many = `${one}s`) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;
const calm = matchMedia("(prefers-reduced-motion: reduce)");

let model, sources, own = true;
let plan, view = { x: 0, y: 0, z: 1 }, goal = null, hover = -1, size = { w: 1, h: 1 };
// What the open page puts on the map: chosen file, files it uses, files that use it, files found, the way between two.
let show = { pick: -1, uses: new Set(), used: new Set(), found: null, way: [], disc: -1 };

// The map

const canvas = $("#map"), ctx = canvas.getContext("2d");
const INK = "#0d1117", SUN = "#ffca25", GREEN = "#66d68f", BLUE = "#7fd3ff";
const font = (px, w = 600) => `${w} ${px}px "Inter Display", Inter, system-ui, sans-serif`;
const sx = (x) => x * view.z + view.x, sy = (y) => y * view.z + view.y;

const shape = (s) => ({ tall: s.w < s.h * 0.8, square: s.w < s.h * 1.45 });
function place(jump = true) {
  plan = layout(model, { ...shape(size), extra: $("#extra").checked });
  goal = null;
  if (jump) view = frame(plan.box);
  later();
}
function frame([a, b, c, d], most = 9) {
  const pad = Math.min(36, size.w * 0.04), low = 70;
  const z = Math.min((size.w - pad * 2) / (c - a), (size.h - pad - low) / (d - b), most);
  return { z, x: size.w / 2 - ((a + c) / 2) * z, y: (size.h - low + pad) / 2 - ((b + d) / 2) * z };
}
function glide(to) {
  if (calm.matches) view = to;
  else goal = { from: { ...view }, to, t: performance.now() };
  later();
}
/** Brings files into view, with some room around them. */
function look(files) {
  const on = files.map((i) => plan.spots.get(i)).filter(Boolean);
  if (!on.length) return glide(frame(plan.box));
  const box = [Math.min(...on.map((s) => s.x - s.r)), Math.min(...on.map((s) => s.y - s.r)), Math.max(...on.map((s) => s.x + s.r)), Math.max(...on.map((s) => s.y + s.r))];
  const room = Math.max(60, (box[2] - box[0]) * 0.12);
  glide(frame([box[0] - room, box[1] - room, box[2] + room, box[3] + room], 4));
}

let waiting = false;
function later() {
  if (waiting) return;
  waiting = true;
  requestAnimationFrame((t) => { waiting = false; draw(t); });
}
const trim = (s, wide) => {
  if (ctx.measureText(s).width <= wide) return s;
  while (s.length > 2 && ctx.measureText(`${s}…`).width > wide) s = s.slice(0, -1);
  return `${s}…`;
};

function draw(now) {
  if (goal) {
    const t = Math.max(0, Math.min(1, (now - goal.t) / 420)), e = 1 - (1 - t) ** 3, { from, to } = goal;
    const z = from.z * (to.z / from.z) ** e, k = Math.abs(to.z - from.z) < 1e-6 ? e : (z - from.z) / (to.z - from.z);
    // The point in the middle moves evenly while the size changes.
    const mid = (v) => [(size.w / 2 - v.x) / v.z, (size.h / 2 - v.y) / v.z];
    const [ax, ay] = mid(from), [bx, by] = mid(to), p = to.z > from.z ? 1 - (1 - e) ** 1.5 : Math.max(0, Math.min(1, k));
    view = { z, x: size.w / 2 - (ax + (bx - ax) * p) * z, y: size.h / 2 - (ay + (by - ay) * p) * z };
    if (t === 1) { view = to; goal = null; } else later();
  }
  const dpr = canvas.width / size.w;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size.w, size.h);

  // The way of a message, dotted, from face to face.
  ctx.strokeStyle = INK;
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(3, 5 * view.z);
  ctx.setLineDash([0, ctx.lineWidth * 2.6]);
  for (let k = 1; k < plan.way.length; k++) {
    const p = plan.way[k - 1], q = plan.way[k];
    ctx.beginPath(); ctx.moveTo(sx(p.x), sy(p.y)); ctx.lineTo(sx(q.x), sy(q.y)); ctx.stroke();
  }
  ctx.setLineDash([]);

  const marked = show.found || show.pick >= 0 || show.way.length;
  for (const d of plan.discs) {
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(sx(d.x), sy(d.y), d.r * view.z, 0, 7); ctx.fill();
    if (show.disc === d.k) { ctx.lineWidth = 5; ctx.strokeStyle = "#fff"; ctx.stroke(); }
  }
  const lit = (i) => i === show.pick || show.uses.has(i) || show.used.has(i) || show.found?.has(i) || show.way.includes(i);
  for (const [i, s] of plan.spots) {
    const x = sx(s.x), y = sy(s.y), r = s.r * view.z, f = model.items[i];
    if (x + r < 0 || y + r < 0 || x - r > size.w || y - r > size.h) continue;
    ctx.globalAlpha = marked && !lit(i) && i !== hover ? 0.28 : 1;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7);
    ctx.fillStyle = i === show.pick || show.way.includes(i) || show.found?.has(i) ? SUN : show.used.has(i) ? BLUE : show.uses.has(i) ? GREEN : f.test ? "#2b3341" : f.words ? "#a9b2c0" : "#fff";
    ctx.fill();
    if (i === hover) { ctx.lineWidth = 3; ctx.strokeStyle = SUN; ctx.stroke(); }
    if (r > 19) {
      const px = Math.min(15, Math.max(10, r * 0.3));
      ctx.font = font(px); ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = f.test && !lit(i) ? "#fff" : INK;
      ctx.fillText(trim(f.name.replace(/\.\w+$/, ""), r * 1.75), x, y);
    }
  }
  ctx.globalAlpha = 1;

  const curve = (a, b, color) => {
    const p = plan.spots.get(a), q = plan.spots.get(b);
    if (!p || !q) return;
    const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1;
    const from = [sx(p.x + (dx / d) * p.r), sy(p.y + (dy / d) * p.r)], to = [sx(q.x - (dx / d) * q.r), sy(q.y - (dy / d) * q.r)];
    const bend = [(from[0] + to[0]) / 2 - dy * 0.12 * view.z, (from[1] + to[1]) / 2 + dx * 0.12 * view.z];
    for (const [w, c] of [[4.5, INK], [2, color]]) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath(); ctx.moveTo(...from); ctx.quadraticCurveTo(...bend, ...to); ctx.stroke(); }
  };
  if (show.pick >= 0) {
    for (const i of show.uses) curve(show.pick, i, GREEN);
    for (const i of show.used) curve(i, show.pick, BLUE);
  }
  for (let k = 1; k < show.way.length; k++) curve(show.way[k - 1], show.way[k], SUN);

  // Names of the faces, above each, always readable. The big ones go first, a name with no room is left out.
  const taken = [];
  for (const d of [...plan.discs].sort((a, b) => b.r - a.r)) {
    const px = Math.max(13, Math.min(30, d.r * view.z * 0.17)), x = sx(d.x), y = sy(d.y - d.r) - 7;
    ctx.font = font(px, 800); ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    const name = model.areas[d.k].name, w = ctx.measureText(name).width / 2 + 4;
    if (taken.some((t) => x - w < t[1] && x + w > t[0] && y - px < t[3] && y > t[2])) continue;
    taken.push([x - w, x + w, y - px, y]);
    ctx.fillStyle = INK;
    ctx.lineWidth = 5; ctx.strokeStyle = SUN; ctx.lineJoin = "round"; ctx.strokeText(name, x, y); ctx.fillText(name, x, y);
  }
  // The names of what is lit, when its circle is too small to hold one.
  const names = [show.pick, ...show.way, ...(show.found ?? []), ...show.used, ...show.uses].filter((i, k, l) => i >= 0 && l.indexOf(i) === k).slice(0, 26);
  for (const i of names) {
    const s = plan.spots.get(i);
    if (!s || s.r * view.z > 26) continue;
    ctx.font = font(13); ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const name = model.items[i].title, w = ctx.measureText(name).width + 14, x = sx(s.x), y = sy(s.y + s.r) + 14;
    if (taken.some((t) => x - w / 2 < t[1] && x + w / 2 > t[0] && y - 11 < t[3] && y + 11 > t[2])) continue;
    taken.push([x - w / 2, x + w / 2, y - 11, y + 11]);
    ctx.fillStyle = INK; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 11, w, 22, 11); ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = SUN; ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.fillText(name, x, y + 1);
  }
}

const hitFile = (px, py, slack = 3) => {
  let best = -1, near = Infinity;
  for (const [i, s] of plan.spots) {
    const d = Math.hypot(sx(s.x) - px, sy(s.y) - py) - s.r * view.z;
    if (d < slack && d < near) { near = d; best = i; }
  }
  return best;
};
const hitDisc = (px, py) => plan.discs.find((d) => Math.hypot(sx(d.x) - px, sy(d.y) - py) < d.r * view.z || (Math.abs(sx(d.x) - px) < 80 && py < sy(d.y - d.r) && py > sy(d.y - d.r) - 30));
function zoomAt(px, py, by) {
  goal = null;
  const z = Math.min(14, Math.max(0.12, view.z * by)), k = z / view.z;
  view = { z, x: px - (px - view.x) * k, y: py - (py - view.y) * k };
  later();
}
const fingers = new Map();
let moved = 0;
canvas.addEventListener("pointerdown", (e) => {
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, [e.offsetX, e.offsetY]);
  if (fingers.size === 1) moved = 0;
});
canvas.addEventListener("pointermove", (e) => {
  if (!plan) return;
  const before = fingers.get(e.pointerId);
  if (!before) return point(e);
  const old = [...fingers.values()];
  fingers.set(e.pointerId, [e.offsetX, e.offsetY]);
  const now = [...fingers.values()];
  goal = null;
  moved += Math.hypot(e.offsetX - before[0], e.offsetY - before[1]);
  if (now.length === 1) {
    if (moved < 5) return;
    canvas.classList.add("drag");
    view.x += e.offsetX - before[0]; view.y += e.offsetY - before[1];
    later();
  } else {
    const far = (p) => Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) || 1, mid = (p, k) => (p[0][k] + p[1][k]) / 2;
    view.x += mid(now, 0) - mid(old, 0); view.y += mid(now, 1) - mid(old, 1);
    zoomAt(mid(now, 0), mid(now, 1), far(now) / far(old));
    moved = 99;
  }
});
const lift = (e) => {
  const tap = fingers.size === 1 && moved < 5 && e.type === "pointerup";
  fingers.delete(e.pointerId);
  canvas.classList.remove("drag");
  if (!tap || !plan) return;
  const i = hitFile(e.offsetX, e.offsetY, e.pointerType === "touch" ? 9 : 3), d = hitDisc(e.offsetX, e.offsetY);
  if (i >= 0) go("at", refOf(model, i));
  else if (d) go("area", model.areas[d.k].id);
};
canvas.addEventListener("pointerup", lift);
canvas.addEventListener("pointercancel", lift);
canvas.addEventListener("pointerleave", () => { hover = -1; $("#tip").hidden = true; if (plan) later(); });
canvas.addEventListener("wheel", (e) => { e.preventDefault(); if (plan) zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : e.deltaMode ? 0.05 : 0.0016))); }, { passive: false });
function point(e) {
  if (e.pointerType === "touch") return;
  const i = hitFile(e.offsetX, e.offsetY), tip = $("#tip");
  canvas.classList.toggle("hit", i >= 0 || !!hitDisc(e.offsetX, e.offsetY));
  if (i !== hover) { hover = i; later(); }
  tip.hidden = i < 0;
  if (i < 0) return;
  const n = model.fileInto[i].size;
  tip.replaceChildren(model.items[i].title, el("small", {}, n ? `Used by ${plural(n, "file")}` : model.items[i].test ? "A test" : "No file uses it directly"));
  tip.style.left = `${Math.max(8, Math.min(e.offsetX + 16, size.w - tip.offsetWidth - 8))}px`;
  tip.style.top = `${Math.max(8, Math.min(e.offsetY + 18, size.h - tip.offsetHeight - 8))}px`;
}
$("#in").onclick = () => zoomAt(size.w / 2, size.h / 2, 1.5);
$("#less").onclick = () => zoomAt(size.w / 2, size.h / 2, 1 / 1.5);
$("#fit").onclick = () => glide(frame(plan.box));
$("#extra").onchange = () => place();

// The panel. Every page of it has an address after the #, so Back works and a link can be shared.

const go = (kind, ...rest) => {
  const to = `#${[kind, ...rest].map(encodeURIComponent).join("/")}`;
  if (to === location.hash) open(); else location.hash = to;
};
const list = (...rows) => el("ul", { className: "list" }, rows.flat().map((r) => el("li", {}, r)));
const button = (text, onclick, className = "pill") => el("button", { type: "button", onclick, className }, text);
const heading = (text, n, cls = "") => el("h2", { className: cls }, text, n === undefined ? null : el("span", {}, ` ${n}`));
/** A long list shows its start, and a button for the rest. */
function some(rows, first = 8) {
  if (rows.length <= first + 2) return list(rows.map((r) => r()));
  const box = list(rows.slice(0, first).map((r) => r()));
  const more = el("li", {}, button(`Show ${rows.length - first} more`, () => more.replaceWith(...rows.slice(first).map((r) => el("li", {}, r()))), ""));
  box.append(more);
  return box;
}
const codeAt = (path, n) => sources.get(path)?.split("\n")[n - 1]?.trim();
const row = (i, note, line, cls = "") => {
  const s = model.items[i], text = line && codeAt(line.path, line.line);
  return el("button", { type: "button", className: cls, onclick: () => go("at", refOf(model, i)) }, el("b", {}, s.title ?? s.name), el("small", {}, note ?? (s.file ? s.path.slice(0, -s.name.length - 1) || "Top folder" : `${s.path.split("/").pop()}, line ${s.line}`)), text ? el("code", {}, text) : null);
};
const github = (path, line) => own && el("a", { className: "pill", target: "_blank", rel: "noopener", href: `${config.repo}/blob/${model.commit || "HEAD"}/${path.split("/").map(encodeURIComponent).join("/")}${line > 1 ? `#L${line}` : ""}` }, "Open on GitHub");
function copy(text, name) {
  const b = button(name, async () => {
    const t = typeof text === "function" ? text() : text;
    try { await navigator.clipboard.writeText(t); } catch {
      const a = el("textarea", { value: t }); document.body.append(a); a.select(); document.execCommand("copy"); a.remove();
    }
    b.textContent = "Copied";
    setTimeout(() => { b.textContent = name; }, 1600);
  });
  return b;
}
function code(path, from, to, hit = 0) {
  const box = el("pre", { tabIndex: 0 });
  box.append(...sources.get(path).split("\n").slice(from - 1, to).map((t, k) => el("span", { className: from + k === hit ? "hit" : "" }, el("i", {}, String(from + k)), t || " ")));
  return box;
}
const command = (text) => el("div", {}, el("pre", { className: "cmd", tabIndex: 0 }, text), copy(text, "Copy"));

const pages = {
  home() {
    const rows = [];
    if (own) {
      rows.push(el("h1", {}, `How ${config.name} fits together`),
        el("p", {}, "Every circle is a file, and bigger means longer. White is code, gray is text, dark is a test. The dotted line is the way of a message."),
        el("div", { className: "row" }, button("Follow a message", () => go("tour", 1), "main sun"), button("Use it with your AI", () => go("ai"))),
        heading("Try asking"), el("div", { className: "row" }, config.tries.map((t) => button(t, () => go("find", t)))),
        heading("I want to…"), list(config.tasks.map((t, k) => el("button", { type: "button", onclick: () => go("task", k + 1) }, el("b", {}, t.say)))));
    } else rows.push(el("h1", {}, "Your map"), el("p", {}, `${plural(model.files, "file")}, ${plural(model.items.length - model.files, "part")}. Areas are the folders of this project.`));
    rows.push(heading("Areas"), list(model.areas.filter((a) => a.files.length).map((a) => el("button", { type: "button", onclick: () => go("area", a.id) }, el("b", {}, a.name), el("small", {}, a.about ?? plural(a.files.length, "file"))))));
    const pick = el("input", { type: "file", accept: ".json", onchange: () => pick.files[0] && other(pick.files[0]) });
    rows.push(el("footer", {},
      el("p", {}, own ? `${plural(model.files, "file")} and ${plural(model.items.length - model.files, "part")}, from commit ${model.commit.slice(0, 7)}, made ${new Date(config.made).toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric" })}. ` : "", "The map comes from ", el("a", { href: "https://github.com/Graphify-Labs/graphify", target: "_blank", rel: "noopener" }, "Graphify"), ". It can miss or mix up a connection, so trust the code over the map."),
      el("div", { className: "row" }, el("label", { className: "pill" }, pick, "Open another project's graph.json"), !own && button("Back to OpenComs", () => location.reload()))));
    return { rows };
  },

  area(id) {
    const k = model.areas.findIndex((a) => a.id === id), a = model.areas[k];
    if (!a) return pages.home();
    const score = (i) => model.fileInto[i].size + model.fileOut[i].size / 1000;
    const files = [...a.files].sort((p, q) => score(q) - score(p)), item = (i) => () => row(i, model.fileInto[i].size ? `Used by ${plural(model.fileInto[i].size, "file")}` : null);
    const start = model.byPath.get(a.start), main = files.filter((i) => !model.items[i].test && i !== start), tests = files.filter((i) => model.items[i].test);
    if (a.extra && !$("#extra").checked) { $("#extra").checked = true; place(); }
    const d = plan.discs.find((x) => x.k === k);
    return {
      rows: [el("h1", {}, a.name), a.about && el("p", {}, a.about), start !== undefined && [heading("Start here"), list(row(start))],
        main.length > 0 && [heading("Files, most used first", main.length), some(main.map(item), 14)], tests.length > 0 && [heading("Tests", tests.length), some(tests.map(item), 5)]],
      show: { disc: k }, box: d && [d.x - d.r, d.y - d.r - 30, d.x + d.r, d.y + d.r],
    };
  },

  at(ref, at) {
    const i = byRef(model, ref);
    if (i < 0) return { rows: [el("h1", {}, "That isn't on this map"), el("p", {}, "It may have moved or been renamed since the link was made. Search for its name.")] };
    return model.items[i].file ? filePage(i, Number(at) || 0) : partPage(i);
  },

  find(q) {
    $("#q").value = q;
    const r = search(model, q, sources);
    const files = new Set([...r.files.slice(0, 8), ...r.parts.slice(0, 5).map((i) => model.items[i].home)]);
    if (!r.files.length && !r.parts.length) return { rows: [el("h1", {}, "Nothing found"), el("p", {}, `Nothing in the code matches “${q}”. Try one word, or part of a name.`)], found: new Set() };
    return {
      rows: [el("h1", {}, `“${q}”`), el("p", { className: "soft" }, "Places to start reading. The map finds words, it doesn't write an answer. For that, hand this to your AI."),
        el("div", { className: "row" }, copy(() => answer(q, r), "Copy for my AI")),
        r.parts.length > 0 && [heading("Functions, types and headings"), some(r.parts.map((i) => () => row(i)), 6)],
        r.files.length > 0 && [heading("Files"), some(r.files.map((i) => () => row(i)), 6)],
        r.lines.length > 0 && [heading("Lines"), some(r.lines.map((l) => () => el("button", { type: "button", onclick: () => go("at", l.path, l.line) }, el("small", {}, `${l.path.split("/").pop()}, line ${l.line}`), el("code", {}, l.text))), 6)]],
      show: { found: files }, files: [...files],
    };
  },

  task(n) {
    const t = own && config.tasks[n - 1];
    if (!t) return pages.home();
    const files = t.at.map((p) => model.byPath.get(p)).filter((i) => i !== undefined);
    return { rows: [el("h1", {}, t.say), el("p", {}, "Open these first, in this order."), list(files.map((i) => row(i))), el("div", { className: "row" }, copy(() => [`${t.say} in ${config.name}. Start with:`, ...t.at.map((p) => `- ${p}`), "", "Read AGENTS.md first."].join("\n"), "Copy for my AI"))], show: { found: new Set(files) }, files };
  },

  tour(n) {
    if (!own) return pages.home();
    const k = Math.min(config.tour.length, Math.max(1, Number(n) || 1)), t = config.tour[k - 1], i = find(model, t.at, t.part), f = model.byPath.get(t.at);
    const way = config.tour.slice(0, k).flatMap((s) => [...(s.via ?? []), s.at]).map((p) => model.byPath.get(p)).filter((x) => x !== undefined);
    const [a, b] = i >= 0 && sources.has(t.at) ? span(sources.get(t.at), model.items[i].line) : [0, 0];
    return {
      rows: [el("h1", {}, "Follow a message"), el("div", { className: "step" }, el("progress", { max: config.tour.length, value: k, ariaLabel: "Progress" }), el("small", {}, `${k} of ${config.tour.length}`)),
        el("p", { className: "say" }, t.say),
        el("div", { className: "row" }, k > 1 && button("Back a step", () => go("tour", k - 1)), k < config.tour.length ? button("Next", () => go("tour", k + 1), "main sun") : button("Done", () => go("home"), "main sun")),
        list(row(i >= 0 ? i : f)), a > 0 && code(t.at, a, Math.min(b, a + 45)), b > a + 45 && el("p", { className: "soft" }, `It goes on to line ${b}.`)],
      show: { way }, files: way.slice(-2 - (t.via?.length ?? 0)), focus: ".main",
    };
  },

  between(a, b) {
    const i = byRef(model, a), j = byRef(model, b);
    if (i < 0 || j < 0) return pages.home();
    const name = (k) => model.items[k].title ?? model.items[k].name;
    let way = route(model, i, j), turned = false;
    if (!way) { way = route(model, j, i); turned = !!way; }
    if (!way) return { rows: [el("h1", {}, "No way between them"), el("p", {}, `Neither ${name(i)} nor ${name(j)} uses the other, also not through other files.`), own && el("p", {}, "Watch, phone, relay and computer talk over the network, which isn't a call in the code. “Follow a message” shows that way.")], show: { found: new Set([i, j]) }, files: [i, j] };
    const steps = way.slice(1).map((to, k) => {
      const all = model.fileOut[way[k]].get(to), e = all.find((x) => !model.items[x.b].file) ?? all[0];
      return row(to, `${name(way[k])} uses ${model.items[e.b].file ? "this file" : model.items[e.b].name} in line ${e.line}`, { path: model.items[way[k]].path, line: e.line });
    });
    return { rows: [el("h1", { className: "code" }, `${name(way[0])} to ${name(way.at(-1))}`), el("p", {}, way.length === 2 ? "They touch directly." : `The shortest way goes through ${plural(way.length - 2, "file")}.`, turned ? " It runs in this direction only." : ""), list(row(way[0]), steps)], show: { way }, files: way };
  },

  ai() {
    return {
      rows: [el("h1", {}, "Use it with your AI"), el("p", {}, "The map saves your AI from reading whole files. It runs on your computer and needs no key."),
        heading("1. Install Graphify, once"), command("uv tool install graphifyy==0.9.133"),
        heading("2. Make the map, again after every pull"), command("graphify update ."),
        heading("3. Ask it"), el("p", {}, "Any AI that can run commands, such as Claude Code or Codex, can use these. AGENTS.md already tells it how."),
        command('graphify query "how does pairing work"\ngraphify callers parseEmotionMarkers\ngraphify affected ClaudeCodeAdapter'),
        heading("Or connect it as tools in Claude Code"), el("p", {}, "Run this in the project's folder. Claude can then ask the map by itself."),
        command('claude mcp add code-map -- uvx --from "graphifyy[mcp]==0.9.133" graphify-mcp graphify-out/graph.json'),
        heading("No install at all"), el("p", {}, "Open any file, function or search here and press “Copy for my AI”. It copies the code, who uses it, and where, ready to paste into any chat."),
        heading("Make this site again"), command("pnpm code-map")],
    };
  },
};

function answer(q, r) {
  return [`Question about the ${own ? config.name : "project's"} code: ${q}`, "", "The code map suggests starting here:", ...r.parts.slice(0, 8).map((i) => `- ${model.items[i].name} (${model.items[i].path}:${model.items[i].line})`), ...r.files.slice(0, 8).map((i) => `- ${model.items[i].path}`), ...r.lines.slice(0, 8).map((l) => `- ${l.path}:${l.line}  ${l.text.slice(0, 160)}`), "", "Read these before you answer, and name the file and line for what you say."].join("\n");
}

const partly = (f) => f.partial && el("p", { className: "note" }, "Graphify could read this file only partly. Some connections are missing here, so search the text too.");
function connect(i) {
  const box = el("form", { className: "row" }, el("input", { type: "search", id: "to", placeholder: "Another file, such as cli.ts", ariaLabel: "Another file", style: "flex:1 1 180px;height:44px;border:2px solid var(--ink);border-radius:22px;padding:0 16px" }), el("button", { className: "pill" }, "Show the way"));
  box.onsubmit = (e) => {
    e.preventDefault();
    const q = box.elements.to.value.trim(), j = q ? model.byPath.get(q) ?? search(model, q, sources, 3).files.find((x) => x !== i) : undefined;
    if (j !== undefined) go("between", model.items[i].path, model.items[j].path);
  };
  return [heading("How does it reach…"), box];
}

function filePage(i, at) {
  const f = model.items[i], out = model.fileOut[i], into = model.fileInto[i];
  const count = (m) => [...m].sort((a, b) => b[1].length - a[1].length);
  const through = (e, side) => { const n = [...new Set(e.map((x) => model.items[x[side]]).filter((s) => !s.file).map((s) => s.name))]; return n.length ? n.slice(0, 4).join(", ") + (n.length > 4 ? ` and ${n.length - 4} more` : "") : null; };
  const users = count(into), tests = users.filter(([k]) => model.items[k].test), code_ = users.filter(([k]) => !model.items[k].test);
  const parts = [];
  const add = (k, deep) => { parts.push(() => row(k, `Line ${model.items[k].line}${model.into[k].size ? `, used in ${plural(model.into[k].size, "place")}` : ""}${model.items[k].byText ? ", connections unknown" : ""}`, null, deep > 1 ? "deep" : deep ? "in" : "")); for (const c of model.items[k].kids) add(c, deep + 1); };
  for (const k of f.kids) add(k, 0);
  const whole = el("div");
  const read = () => { whole.replaceChildren(code(f.path, 1, Infinity, at)); if (at) requestAnimationFrame(() => { const h = whole.querySelector(".hit"); if (h) h.parentNode.scrollTop = h.offsetTop - h.parentNode.offsetTop - 120; }); };
  if (at && sources.has(f.path)) read();
  return {
    rows: [el("h1", { className: "code" }, f.title), el("p", { className: "soft" }, f.path), partly(f),
      el("div", { className: "row" }, sources.has(f.path) && button("Read the file", read), github(f.path, at), copy(() => brief(model, i, sources), "Copy for my AI")), whole,
      code_.length > 0 && [heading("Used by", code_.length, "used"), some(code_.map(([k, e]) => () => row(k, through(e, "b"))))],
      out.size > 0 && [heading("Uses", out.size, "uses"), some(count(out).map(([k, e]) => () => row(k, through(e, "b"))))],
      tests.length > 0 && [heading("Tests that touch it", tests.length), some(tests.map(([k]) => () => row(k)), 4)],
      parts.length > 0 && [heading("What's in it", parts.length), some(parts, 14)], connect(i)],
    show: { pick: i, uses: new Set(out.keys()), used: new Set(into.keys()) }, files: [i, ...out.keys(), ...into.keys()],
  };
}

function partPage(i) {
  const s = model.items[i], f = model.items[s.home], text = sources.get(s.path);
  const rowsOf = (m, back) => [...m].sort((a, b) => model.items[a[0]].path === s.path ? -1 : model.items[b[0]].path === s.path ? 1 : 0).map(([k, e]) => () => {
    const o = model.items[k], where = back ? o.path : s.path;
    return row(k, `${o.file ? "In" : o.path.split("/").pop()}${o.file ? "" : ","} line ${e.lines.slice(0, 4).join(", ")}${e.guess ? ". A guess" : ""}`, back ? { path: where, line: e.lines[0] } : null);
  });
  const real = new Map([...model.into[i]].filter(([, e]) => !e.imports)), used = real.size ? real : model.into[i];
  const hits = affected(model, i), files = new Set(hits.map((h) => model.items[h.i].file ? h.i : model.items[h.i].home));
  files.delete(s.home);
  const other = mentions(model, i, sources), kids = s.kids.map((k) => () => row(k));
  const [a, b] = text ? span(text, s.line, f.words) : [0, 0];
  const ripple = [...files].sort((p, q) => model.items[p].test - model.items[q].test);
  const near = (m) => [...m.keys()].map((k) => (model.items[k].file ? k : model.items[k].home)).filter((k) => k !== s.home);
  const uses = new Set(near(model.out[i])), usedBy = new Set(near(model.into[i]));
  let snippet = null;
  if (text) {
    snippet = el("div", {}, code(s.path, a, Math.min(b, a + 59), s.line));
    if (b > a + 59) snippet.append(button(`Show all ${b - a + 1} lines`, () => snippet.replaceChildren(code(s.path, a, b, s.line))));
  }
  return {
    rows: [el("h1", { className: "code" }, s.name), el("p", { className: "soft" }, `${s.path}, line ${s.line}`), partly(f),
      s.byText && !f.partial && el("p", { className: "note" }, "Graphify skipped this one, so its connections are unknown. See “The name also stands in”."), snippet,
      el("div", { className: "row" }, button(`All of ${f.name}`, () => go("at", s.path)), github(s.path, s.line), copy(() => brief(model, i, sources), "Copy for my AI")),
      used.size > 0 && [heading("Used by", used.size, "used"), some(rowsOf(used, true))],
      model.out[i].size > 0 && [heading("Uses", model.out[i].size, "uses"), some(rowsOf(model.out[i], false))],
      kids.length > 0 && [heading("Inside it", kids.length), some(kids, 10)],
      ripple.length > 0 && [heading("A change could reach", plural(ripple.length, "file")), el("p", { className: "soft" }, "What uses it, and what uses that, three steps far."), some(ripple.map((k) => () => row(k)), 5)],
      other.length > 0 && [heading("The name also stands in"), el("p", { className: "soft" }, "Found as text. It may be something else with the same name."), some(other.map((l) => () => el("button", { type: "button", onclick: () => go("at", l.path, l.line) }, el("small", {}, `${l.path.split("/").pop()}, line ${l.line}`), el("code", {}, l.text))), 5)]],
    show: { pick: s.home, uses, used: usedBy }, files: [s.home, ...uses, ...usedBy],
  };
}

let first = true;
function open() {
  let parts;
  try { parts = location.hash.slice(1).split("/").map(decodeURIComponent); } catch { parts = []; }
  const kind = Object.hasOwn(pages, parts[0]) ? parts[0] : "home";
  if (kind !== "find") $("#q").value = "";
  const page = pages[kind](...parts.slice(1));
  // Something from the website or the videos is only on the map with the switch on.
  if ((page.files ?? []).slice(0, kind === "find" ? 3 : 1).some((i) => model.areas[model.items[i].area].extra) && !$("#extra").checked) { $("#extra").checked = true; place(false); }
  show = { pick: -1, uses: new Set(), used: new Set(), found: null, way: [], disc: -1, ...page.show };
  const v = $("#view");
  v.replaceChildren(...page.rows.flat(3).filter(Boolean));
  v.scrollTop = 0;
  $("#back").hidden = kind === "home";
  if (!first) (page.focus ? v.querySelector(page.focus) : v)?.focus({ preventScroll: true });
  first = false;
  if (page.box) glide(frame(page.box));
  else if (page.files) look(page.files);
  else glide(frame(plan.box));
}
addEventListener("hashchange", open);
$("#home").onclick = () => go("home");
$("#back").onclick = () => history.length > 1 ? history.back() : go("home");
$("#ask").onsubmit = (e) => { e.preventDefault(); const q = $("#q").value.trim(); if (q) { go("find", q); $("#q").blur(); } };
addEventListener("keydown", (e) => { if (e.key === "/" && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) { e.preventDefault(); $("#q").focus(); } });

/** Shows a graph.json of another project. It stays in this page and goes nowhere. */
async function other(file) {
  try {
    const next = buildModel(slim(JSON.parse(await file.text())));
    if (!next.files) throw new Error("There are no files in this map.");
    model = next; sources = new Map(); own = false;
    $("#extra").checked = false; $("#extra").parentNode.hidden = true;
    history.replaceState(null, "", "#home");
    place(); open();
  } catch (e) {
    $("#view").prepend(el("p", { className: "note", role: "alert" }, e instanceof SyntaxError ? "This file isn't JSON. Choose graphify-out/graph.json." : e.message));
    $("#view").scrollTop = 0;
  }
}

function resize() {
  const r = $("#field").getBoundingClientRect(), was = size;
  size = { w: Math.max(1, r.width), h: Math.max(1, r.height) };
  const dpr = Math.min(3, devicePixelRatio || 1);
  canvas.width = Math.round(size.w * dpr); canvas.height = Math.round(size.h * dpr);
  if (!plan) return;
  if (JSON.stringify(shape(was)) !== JSON.stringify(shape(size))) place();
  else { goal = null; view.x += (size.w - was.w) / 2; view.y += (size.h - was.h) / 2; draw(performance.now()); }
}

try {
  const [g, s] = await Promise.all([unpack("#graph"), unpack("#sources"), document.fonts?.load(font(16, 800)), document.fonts?.load(font(16))]);
  sources = new Map(s);
  model = buildModel(g, config.areas);
  resize();
  place();
  $("#wait").remove();
  open();
  const watch = new ResizeObserver(resize);
  watch.observe($("#field"));
} catch (e) {
  $("#wait").textContent = "The map couldn't open. Use a browser from 2023 or newer.";
  console.error(e);
}
