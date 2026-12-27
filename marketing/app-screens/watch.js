// The watch app, drawn live. Each part follows its Kotlin file in apps/android/wear, named above it.
import { agentOf, alpha, badge, clamp, clipped, clock, disc, easeOut, hasLogo, heightOf, icon, inkOf, label, layer, lerp, logoFace, ring, round, text, widthOf } from './lib.js';

const D = 225; // dp, a 44 mm watch
const C = D / 2;
const Muted = '#8B95A5', Surface = '#181D25', Pill = '#2A3342', Amber = '#F6AD55', Red = '#E5484D', Gold = '#FFD166', Button = '#20262F';
const wear = (size, o = {}) => ({ size, spacing: 0.18, color: '#fff', ...o });

/**
 * Draws one moment of the watch. The same state always gives the same picture. See README.md for every field.
 * Returns where things to tap are, as { name: [u, v] } with 0..1 from the top left, so a finger can find them.
 */
export function drawWatch(ctx, state, { logos = 'cleared', size = ctx.canvas.width } = {}) {
  const s = { page: 0, t: 0, ...state };
  const env = { x: ctx, logos, t: s.t, hits: {}, press: s.press ?? {}, dy: 0 };
  ctx.save();
  ctx.scale(size / D, size / D);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, D, D);
  if (s.recording) recordingScreen(env, s.recording);
  else if (s.asleep) resting(env, s.asleep);
  else {
    const pages = s.pages ?? [];
    const at = clamp(s.page, 0, pages.length - 1);
    pages.forEach((p, i) => {
      if (Math.abs(i - at) >= 1) return;
      const hits = {};
      ctx.save();
      ctx.translate((i - at) * D, 0);
      clipped(ctx, (c) => c.rect(0, 0, D, D), () => PAGES[p.type ?? 'agent']({ ...env, hits: Math.abs(i - at) < 0.5 ? env.hits : hits }, p));
      ctx.restore();
    });
    const near = pages[Math.round(at)];
    const face = near && (near.type ?? 'agent') === 'agent' && (near.stage ?? 'logo') === 'logo';
    if (pages.length && !near.whole) dots(ctx, at, pages.length, face ? inkOf(agentOf(near.agent), logos) : '#FFFFFF');
    if (s.volume != null) volume(env, s.volume);
    if (s.count) { count(ctx, s.count, C, 15, 22); env.hits.count = [C, 15]; }
    if (s.replied) replied(env, s.replied);
    if (s.ask) layer(ctx, s.ask.shown ?? 1, 1, C, C, () => (s.ask.whole ? request : approval)(env, s.ask));
  }
  ctx.restore();
  return Object.fromEntries(Object.entries(env.hits).map(([k, [a, b]]) => [k, [a / D, b / D]]));
}

/** What a touch does to a button: it lights up a little. */
function button(env, name, l, t, w, h, fill, r = h / 2) {
  round(env.x, l, t, w, h, r, fill);
  const p = env.press[name] ?? 0;
  if (p) round(env.x, l, t, w, h, r, `rgba(255,255,255,${0.22 * p})`);
  env.hits[name] = [l + w / 2, t + h / 2 + env.dy];
}

/** WatchActivity.kt, PageDots */
function dots(x, at, n, color) {
  const r = C - 6;
  for (let i = 0; i < n; i++) {
    const a = ((90 - (i - (n - 1) / 2) * 5) * Math.PI) / 180;
    const on = clamp(1 - Math.abs(i - at));
    disc(x, C + r * Math.cos(a), C + r * Math.sin(a), 2 + on, alpha(color, 0.38 + 0.62 * on));
  }
}

const PAGES = { agent: agentPage, recorder: recorderPage, settings: settingsPage, messages: messagesPage };

/** TalkPage.kt. One agent: its logo, then what you say, then what it answers. */
function agentPage(env, p) {
  const { x, logos, t } = env;
  const a = agentOf(p.agent);
  const stage = p.stage ?? 'logo', from = p.from ?? stage, k = from === stage ? 1 : clamp(p.k ?? 1);
  // [k] runs over the 0.35 s one stage takes to become the next
  const show = (name) => (name === stage ? (k === 1 ? 1 : clamp((k * 350 - 90) / 260)) : name === from ? clamp(1 - k * 1.5) : 0);
  const big = stage === 'logo' ? (from === 'logo' ? 1 : k) : from === 'logo' ? clamp(1 - k * 1.35) : 0;
  if (big > 0) layer(x, big, stage === 'logo' ? lerp(0.7, 1, easeOut(big)) : lerp(0.6, 1, big), C, C, () => logoFace(x, a, C, C, D, logos));
  const ink = inkOf(a, logos);
  if (p.listening) {
    const l = clamp(p.level ?? 0.4);
    const w = 3 + 5 * l;
    ring(x, C, C, C - w / 2, w, alpha(stage === 'logo' ? ink : a.accent, 0.45 + 0.5 * l));
  }
  const grow = (name) => (name === stage ? lerp(0.8, 1, easeOut(k)) : lerp(1, 0.7, k));
  const letGo = p.released ? 'Sending…' : p.byButton ? 'Press again to send' : 'Let go to send';
  for (const name of new Set([from, stage])) {
    if (name === 'logo') {
      const line = p.listening ? letGo : `Hold to talk to ${p.name ?? a.name}`;
      const o = wear(D * clamp(1.16 / line.length, 0.043, 0.056), { weight: 600, color: ink });
      layer(x, stage === 'logo' ? big : show('logo'), 1, C, C, () => label(x, line, C, D * 0.865, o));
      continue;
    }
    layer(x, show(name), grow(name), C, D * 0.4, () => {
      if (name === 'wait') badge(x, a, C, D * 0.44, D * 0.6, p.listening ? 'listening' : 'thinking', t, logos);
      if (name === 'you') words(x, p.said ?? '', p.listening ? '#fff' : 'rgba(255,255,255,.6)', D * 0.8, p.saidShown, 1);
      if (name === 'reply') words(x, p.reply ?? '', '#fff', D * 0.755, undefined, p.scroll ?? 0);
    });
  }
  if (stage === 'logo') return;
  layer(x, show(stage), 1, C, C, () => {
    const foot = (s, cx, color) => label(x, s, cx, D * 0.865, wear(D * 0.053, { color }));
    if (p.listening) foot(letGo, C, a.accent);
    else if (stage !== 'reply') {
      const s = p.status ?? 'Thinking…';
      const w = widthOf(x, s, wear(D * 0.053));
      const b = stage === 'you' ? D * 0.12 : 0;
      if (b) badge(x, a, C - (w + b) / 2 + b / 2, D * 0.865, b, 'thinking', t, logos);
      foot(s, C + b / 2, Muted);
    } else actions(env, a, p);
  });
}

/** TalkPage.kt, Words: big when short, smaller when long, and it scrolls when it doesn't fit. */
function words(x, s, color, bottom, shown, follow) {
  const size = s.length <= 36 ? 22 : s.length <= 80 ? 18 : 16;
  const o = wear(size, { line: size * 1.28, weight: 500, align: 'center', color, shown });
  const top = D * 0.12, w = D * 0.76, h = heightOf(x, s, o, w), room = bottom - top;
  if (h <= room) return text(x, s, C - w / 2, top + (room - h) / 2, w, o);
  clipped(x, (c) => c.rect(0, top, D, room), () => text(x, s, C - w / 2, top - (h - room) * clamp(follow), w, o));
}

/** ReplyActions.kt */
function actions(env, a, p) {
  const { x } = env;
  const y = 190.1, h = D * 0.16, phone = p.phone !== false;
  const o = wear(D * 0.07, { weight: 600 });
  const more = p.more ? widthOf(x, 'More', o) + D * 0.16 : 0;
  const mic = !(p.more && phone) ? D * 0.08 : 0;
  let l = C - (mic + (more ? more + 8 : 0) + (phone ? 48 : 0)) / 2;
  if (mic) { icon(x, 'micSolid', l + mic / 2, y, mic, a.accent); l += mic; }
  if (more) { button(env, 'more', l + 4, y - h / 2, more, h, Pill); label(x, 'More', l + 4 + more / 2, y, o); l += more + 8; }
  if (phone) { button(env, 'phone', l + 24 - h / 2, y - h / 2, h, h, Pill); icon(x, 'phoneSmall', l + 24, y, h * 0.55, '#fff'); }
}

/** ApprovalPage.kt. `scroll` goes from 0, the top, to 1, the end. */
function approval(env, q) {
  const { x } = env;
  x.fillStyle = '#000';
  x.fillRect(0, 0, D, D);
  const l = 26, w = D - 52;
  const run = (draw) => {
    let y = 30;
    const put = (s, o, gap = 0) => { y += (draw ? text(x, s, l, y, w, o) : heightOf(x, s, o, w)) + gap; };
    put(`${q.from} needs your OK`, wear(13, { color: Amber, align: 'center' }), 4);
    put(q.title, wear(18, { weight: 600, align: 'center', line: 22 }), q.to ? 6 : 0);
    if (q.to) put(`To: ${q.to}`, wear(14, { align: 'center' }));
    if (draw) { button(env, 'phone', C - 18, y + 6, 36, 36, Surface); icon(x, 'phoneSmall', C, y + 24, 20, '#fff'); }
    y += 48;
    if (q.about) put(q.about, wear(13, { color: Muted, align: 'center', line: 17 }), 8);
    put(q.text, wear(14, { color: '#D5DAE2', line: 19 }), 14);
    if (q.note) put(q.note, wear(13, { color: Muted, align: 'center' }), 8);
    for (const [name, s, ink, fill, gap] of [['deny', 'Deny', '#fff', Pill, 8], ['allow', 'Allow', '#0E1116', '#68D391', 4]]) {
      if (draw) { x.save(); if (q.note) x.globalAlpha *= 0.4; button(env, name, l, y, w, 48, fill); x.restore(); label(x, s, C, y + 24, wear(16, { weight: 600, color: ink })); }
      y += 48 + gap;
    }
    if (draw) label(x, 'Later', C, y + 22, wear(14, { color: Muted }));
    return y + 44 + 44;
  };
  const far = Math.max(0, run(false) - D);
  const dy = -far * clamp(q.scroll ?? 0);
  x.save();
  x.translate(0, dy);
  scrolled(env, dy, () => run(true));
  x.restore();
}
/**
 * ApprovalPage.kt from app 0.1.838 on: who, what, Deny and Allow on one screen that never scrolls. `whole: true` picks it.
 * `cut: true` = there is more than fits. The agent's badge is left out where its logo may not be shown.
 */
function request(env, q) {
  const { x, logos } = env;
  x.fillStyle = '#000';
  x.fillRect(0, 0, D, D);
  const a = agentOf(q.agent ?? q.from), name = wear(13, { color: Amber, weight: 500 });
  const logo = q.agent && hasLogo(a, logos) ? 25 : 0, w = widthOf(x, q.from, name);
  if (logo) badge(x, a, C - (w + logo) / 2 + 10, D * 0.06 + 10, 20, 'idle', env.t, logos);
  label(x, q.from, C + logo / 2, D * 0.06 + 10, name);
  const wide = D * 0.82, top = D * 0.06 + 20, line = q.note ?? (q.cut ? 'Read all' : ''), bottom = D - 48 - 30 - 3 - (line ? 16 : 0);
  const rows = [[q.title, wear(18, { weight: 600, align: 'center', line: 22 })], ...(q.to ? [[`To: ${q.to}`, wear(13, { align: 'center', line: 16 })]] : [])];
  const words = wear(14, { color: '#D5DAE2', line: 18, align: q.cut ? undefined : 'center' });
  const head = rows.reduce((h, [s, o]) => h + heightOf(x, s, o, wide), 0), room = Math.floor((bottom - top - head) / 18) * 18;
  const body = Math.min(heightOf(x, q.text, words, wide), room);
  let y = top + (bottom - top - head - body) / 2;
  for (const [s, o] of rows) y += text(x, s, C - wide / 2, y, wide, o);
  clipped(x, (c) => c.rect(0, y, D, body), () => text(x, q.text, C - wide / 2, y, wide, words));
  if (line) label(x, line, C, bottom + 8, wear(13, { weight: 500, color: q.note ? Muted : '#7DD3FC' }));
  const half = (D * 0.77 - 5) / 2, t = D - 48 - 30;
  for (const [key, s, ink, fill, l, r] of [['deny', 'Deny', '#fff', Pill, C - half - 2.5, [26, 10, 10, 26]], ['allow', 'Allow', '#0E1116', '#68D391', C + 2.5, [10, 26, 26, 10]]]) {
    x.save();
    if (q.note) x.globalAlpha *= 0.4;
    button(env, key, l, t, half, 48, fill, r);
    x.restore();
    label(x, s, l + half / 2, t + 24, wear(16, { weight: 600, color: ink }));
  }
  label(x, 'Later', C, D - 16, wear(14, { color: Muted }));
}
/** Things to tap inside something scrolled are where they appear, not where they were laid out. */
function scrolled(env, dy, draw) {
  const was = env.dy;
  env.dy += dy;
  draw();
  env.dy = was;
}

/** RecorderScreens.kt, RecorderPage */
function recorderPage(env, p) {
  const { x } = env;
  const top = (D - (92 + 12 + 20 + 4 + 16)) / 2;
  button(env, 'record', C - 46, top, 92, 92, Surface);
  disc(x, C, top + 46, 26, Red);
  label(x, p.title ?? 'Record', C, top + 114, wear(18, { weight: 600 }));
  label(x, p.note ?? 'Tap to start', C, top + 136, wear(13, { color: Muted }));
}

/** RecorderScreens.kt, RecordingScreen. `seconds`, `marks`, `paused`, `dim`, `stopping`. */
function recordingScreen(env, r) {
  const { x } = env;
  const marks = r.marks ?? 0;
  const pill = (name, s, l, t, w, h, { fill = Button, ink = '#fff', left } = {}) => {
    button(env, name, l, t, w, h, fill);
    const o = wear(15, { weight: 600, color: ink });
    const tw = widthOf(x, s, o), pad = left ? 23 : 0;
    if (left === 'star') icon(x, 'star', l + w / 2 - (tw + pad) / 2 + 8, t + h / 2, 16, Gold);
    if (left === 'dot') disc(x, l + w / 2 - (tw + pad) / 2 + 8, t + h / 2, 7, Red);
    label(x, s, l + w / 2 + pad / 2, t + h / 2, o);
  };
  if (r.dim) {
    disc(x, C, 62, 5, r.paused ? Muted : alpha(Red, 0.6));
    label(x, clock(r.seconds), C, 100, wear(42, { weight: 300, color: '#9AA3AF' }));
    if (marks) { icon(x, 'star', C - 9, 136, 16, alpha(Gold, 0.6)); label(x, String(marks), C + 10, 136, wear(15, { color: '#9AA3AF' })); }
    label(x, 'Tap for buttons', C, marks ? 164 : 146, wear(12, { color: Muted }));
    return;
  }
  if (r.stopping) {
    label(x, 'Stop recording?', C, 60, wear(17, { weight: 600 }));
    pill('stopNow', 'Stop', C - 65, 82, 130, 46, { fill: Red });
    pill('cancel', 'Cancel', C - 65, 136, 130, 46);
    return;
  }
  const top = (D - 148) / 2;
  const state = r.paused ? 'Paused' : 'Recording';
  const o = wear(12, { color: Muted });
  const w = widthOf(x, state, o);
  disc(x, C - (w + 14) / 2 + 4, top + 7, 4, r.paused ? Muted : Red);
  label(x, state, C + 7, top + 7, o);
  label(x, clock(r.seconds), C, top + 32, wear(32, { weight: 300 }));
  if (r.paused) pill('resume', 'Resume', C - 75, top + 54, 150, 44, { left: 'dot' });
  else {
    pill('highlight', marks ? `Highlight · ${marks}` : 'Highlight', C - 75, top + 54, 150, 44, { left: 'star' });
    const pop = r.pop ?? 0; // a highlight that was just set, 1 to 0. Not in the app, off unless asked for.
    if (pop) icon(x, 'star', C, top + 76 - 60 * (1 - pop), 30, alpha(Gold, pop));
  }
  if (r.paused) pill('stop', 'Stop', C - 32, top + 104, 64, 40, { ink: '#FF8A8E' });
  else { pill('pause', 'Pause', C - 67, top + 104, 64, 40); pill('stop', 'Stop', C + 3, top + 104, 64, 40, { ink: '#FF8A8E' }); }
}

/** SettingsPage.kt. `offer` = the update button's words, `busy` = it is downloading or installing. */
function settingsPage(env, p) {
  const { x } = env;
  const h = 21 + 14 + 40.4 + (p.offer ? 48.4 : 0) + 14 + 14;
  let y = (D - h) / 2;
  label(x, 'Settings', C, y + 10.5, wear(18, { weight: 600 }));
  y += 35;
  const say = p.phone === false ? ['Phone not connected', Amber] : ['Phone connected', '#68D391'];
  const w = widthOf(x, say[0], wear(14)) + 48;
  round(x, C - w / 2, y, w, 40.4, 21, Surface);
  disc(x, C - w / 2 + 20, y + 20, 4, say[1]);
  label(x, say[0], C + 8, y + 20, wear(14));
  y += 40.4;
  if (p.offer) {
    const o = wear(14, { weight: 600, color: p.busy ? '#fff' : '#000' });
    const b = widthOf(x, p.offer, o) + 32;
    button(env, 'update', C - b / 2, y + 8, b, 40.4, p.busy ? Surface : '#7DD3FC');
    label(x, p.offer, C, y + 28.2, o);
    y += 48.4;
  }
  label(x, `Version ${p.version}`, C, y + 21, wear(12, { color: Muted }));
}

/** MessagesPage.kt, bubbles(): where each logo goes, as parts of the screen from its middle. */
export function bubbles(n) {
  const around = (m, r, size) => Array.from({ length: m }, (_, i) => { const a = ((-90 + (i * 360) / m) * Math.PI) / 180; return [r * Math.cos(a), r * Math.sin(a), size]; });
  if (n <= 1) return [[0, -0.04, 0.5]].slice(0, n);
  if (n === 2) return [[-0.21, -0.03, 0.36], [0.21, -0.03, 0.36]];
  if (n === 3) return [[0, -0.24, 0.3], [-0.2, 0.11, 0.3], [0.2, 0.11, 0.3]];
  if (n === 4) return [-0.21, 0.14].flatMap((y) => [[-0.17, y, 0.26], [0.17, y, 0.26]]);
  if (n <= 7) return [[0, 0, 0.26], ...around(n - 1, 0.29, 0.26)];
  return [[0, 0, 0.17], ...around(6, 0.19, 0.17), ...around(Math.min(n - 7, 12), 0.375, 0.17)].slice(0, n);
}

/** MessagesPage.kt. `from` = [{ agent, count, shown }], the newest first; `shown` 0..1 lets one appear. */
function messagesPage(env, p) {
  const { x, logos } = env;
  const all = p.from ?? [];
  bubbles(all.length).forEach(([bx, by, part], i) => {
    const m = all[i], a = agentOf(m.agent), d = D * part, cx = C + bx * D, cy = C + by * D, k = m.shown ?? 1;
    env.hits[a.kind ?? m.agent] = [cx, cy];
    layer(x, clamp(k * 2), Math.max(0.01, k) * (1 - 0.06 * (env.press[m.agent] ?? 0)), cx, cy, () => {
      disc(x, cx, cy, d * 0.47, Surface);
      logoFace(x, a, cx, cy, d * 0.94, logos);
      ring(x, cx, cy, d * 0.47 - 0.5, 1, 'rgba(255,255,255,.18)');
      const b = Math.min(D * 0.105, d * 0.42);
      count(x, m.count ?? 1, cx + d / 2 - b / 2, cy - d / 2 + b / 2, b);
      if (all.length <= 4) label(x, a.name, cx, cy + d / 2 + D * 0.045, wear(D * 0.053, { weight: 500 }));
    });
  });
}

/** StayOpen.kt, CountBadge */
function count(x, n, cx, cy, d) {
  disc(x, cx, cy, d / 2, '#000');
  disc(x, cx, cy, d * 0.43, '#FF3B30');
  label(x, n > 9 ? '9+' : String(n), cx, cy, { size: d * 0.56, weight: 700, color: '#fff' });
}

/** StayOpen.kt, ReplyWaiting. `agent`, and `shown` 0..1 to let it appear. */
function replied(env, r) {
  const { x, logos } = env;
  const a = agentOf(r.agent), o = wear(13, { weight: 500 }), s = `${a.name} replied`;
  const w = widthOf(x, s, o) + 48, h = 38;
  layer(x, r.shown ?? 1, 1, C, 33, () => {
    button(env, 'replied', C - w / 2, 14, w, h, 'rgba(34,42,53,.94)');
    logoFace(x, a, C - w / 2 + 21, 14 + h / 2, 18, logos);
    label(x, s, C + 12, 14 + h / 2, o);
  });
}

/** SideDrags.kt, VolumeArc */
function volume({ x }, v) {
  const r = C - 6.5;
  ring(x, C, C, r, 13, 'rgba(0,0,0,.75)', 140, 80);
  ring(x, C, C, r, 7, '#39414E', 140, 80);
  if (v > 0) ring(x, C, C, r, 7, '#fff', 140, 80 * v);
}

/** StayOpen.kt, RestingScreen: the wrist is turned away. */
function resting({ x, logos }, r) {
  const h = (r.agent ? 48 : 0) + 40 + (r.note ? 18 : 0);
  let y = (D - h) / 2;
  if (r.agent) { layer(x, 0.6, 1, C, y + 20, () => logoFace(x, agentOf(r.agent), C, y + 20, 40, logos)); y += 48; }
  label(x, r.time ?? '10:09 AM', C, y + 20, wear(34, { weight: 300, color: '#9AA3AF' }));
  if (r.note) label(x, r.note, C, y + 49, wear(13, { color: Muted }));
}
