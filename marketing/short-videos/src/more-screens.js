// Moments of the app that marketing/app-screens doesn't draw yet. Each follows its Kotlin file, named above it.
// Like there: a state goes in, a picture comes out, and it returns where the things to tap are.
import { agentOf, alpha, badge, clamp, clipped, disc, heightOf, icon, label, layer, ring, round, text, widthOf } from '../../app-screens/lib.js';

const Bg = '#0E1116', Card = '#181D25', Hairline = '#262D38', Ink = '#F3F5F8', Muted = '#9DA7B6', Brand = '#7DD3FC';
const spotsOf = (hits, w, h) => Object.fromEntries(Object.entries(hits).map(([k, [x, y]]) => [k, [x / w, y / h]]));

/** Viewer.kt and ReplyView.kt: all of an answer on the watch. items: { title } { words } { item } { bars: [[name, shown, 0 to 1]], about } { link, site }. scroll 0 to 1. */
export function drawViewer(x, { agent, items, scroll = 0, press = {} }) {
  const D = 225, L = D * .12, w = D - 2 * L, accent = agentOf(agent).accent, size = x.canvas.width, hits = {};
  const wear = (s, o = {}) => ({ size: s, line: s * 1.28, spacing: .18, weight: 500, color: '#fff', ...o });
  const run = (y0, draw) => {
    let y = y0;
    const put = (s, o, l = L, room = w) => { const h = heightOf(x, s, o, room); if (draw) text(x, s, l, y, room, o); return h; };
    items.forEach((it, i) => {
      if (i) y += 8;
      if (it.title) y += put(it.title, wear(17, { weight: 700 }));
      else if (it.words) y += put(it.words, wear(16));
      else if (it.item) { if (draw) text(x, it.mark ?? '•', L, y, 20, wear(16, { color: accent })); const by = it.mark?.length > 1 ? 20 : 13; y += put(it.item, wear(16), L + by, w - by); }
      else if (it.bars) {
        if (it.about) y += put(it.about, wear(13, { color: '#8B95A5', line: 15.6 })) + 6;
        it.bars.forEach(([name, shown, part], n) => {
          if (n) y += 6;
          if (draw) { text(x, name, L, y, w, wear(15, { line: 18 })); text(x, shown, L, y, w, wear(15, { line: 18, weight: 700, align: 'right' })); round(x, L, y + 20, w, 6, 3, Card); round(x, L, y + 20, w * part, 6, 3, accent); }
          y += 26;
        });
      } else if (it.link) {
        if (draw) {
          round(x, L, y, w, 48, 16, Card); if (press.link) round(x, L, y, w, 48, 16, `rgba(255,255,255,${.22 * press.link})`);
          icon(x, 'phoneSmall', L + 21, y + 24, 18, accent); text(x, it.link, L + 40, y + 8, w - 52, wear(14, { line: 18 })); text(x, it.site, L + 40, y + 25, w - 52, wear(12, { line: 15, weight: 400, color: '#8B95A5' }));
          hits.link = [D / 2, y + 24];
        }
        y += 48;
      }
    });
    if (draw) { disc(x, D / 2, y + 8 + 24, 18, Card); icon(x, 'phoneSmall', D / 2, y + 8 + 24, 20, '#fff'); hits.phone = [D / 2, y + 32]; }
    return y + 8 + 48 + D * .09;
  };
  x.save(); x.scale(size / D, size / D); x.fillStyle = '#000'; x.fillRect(0, 0, D, D);
  const all = run(D * .2, false), far = Math.max(0, all - D), at = far * clamp(scroll);
  run(D * .2 - at, true);
  if (far) { const sweep = 34, len = sweep * D / all; ring(x, D / 2, D / 2, D / 2 - 5, 4, 'rgba(255,255,255,.3)', -sweep / 2, sweep); ring(x, D / 2, D / 2, D / 2 - 5, 4, '#fff', -sweep / 2 + (sweep - len) * clamp(scroll), len); }
  x.restore(); return spotsOf(hits, D, D);
}

const W = 360, H = 780, TOP = 34, L = 20, R = W - 20, IN = R - L, type = (size, o = {}) => ({ size, line: 24, spacing: .5, color: Ink, ...o });
function page(x, title, draw) {
  const size = x.canvas.width, hits = {};
  x.save(); x.scale(size / W, size / W); x.fillStyle = Bg; x.fillRect(0, 0, W, H);
  icon(x, 'back', 28, TOP + 34, 30, Ink); text(x, title, 60, TOP + 20.5, IN - 40, type(22, { line: 27, weight: 600, spacing: -.22 }));
  draw(hits, TOP + 62); round(x, W / 2 - 54, H - 9, 108, 4, 2, 'rgba(255,255,255,.55)');
  x.restore(); return spotsOf(hits, W, H);
}
const tick = (x, cx, cy, on) => { if (on) { disc(x, cx, cy, 12, Brand); icon(x, 'check', cx, cy, 14, Bg); } else ring(x, cx, cy, 11.25, 1.5, alpha(Muted, .6)); };
const lit = (x, hits, name, press, y, h) => { hits[name] = [W / 2, y + h / 2]; if (press?.[name]) { x.fillStyle = `rgba(255,255,255,${.16 * press[name]})`; x.fillRect(L, y, IN, h); } };

/** ModelScreens.kt, TunePage. list: [{ id, name, about, best }] */
export const drawModels = (x, { agent, list, on, press }) => page(x, 'Model', (hits, y) => {
  text(x, `What ${agentOf(agent).name} answers with`, L, y + 4, IN, type(15, { line: 21, color: Muted })); y += 42;
  const h = 64; round(x, L, y, IN, h * list.length, 20, Card);
  clipped(x, p => p.roundRect(L, y, IN, h * list.length, 20), () => list.forEach((m, i) => {
    const t = y + i * h; lit(x, hits, m.id, press, t, h);
    text(x, m.name, L + 16, t + 11, 200, type(16, { line: 21, weight: 500 })); text(x, m.about, L + 16, t + 32, 230, type(14, { line: 20, spacing: .1, color: Muted }));
    if (m.best) { const o = type(12, { weight: 500, spacing: .1, color: Brand }), w = widthOf(x, 'Recommended', o) + 20; round(x, R - 52 - w, t + 16, w, 32, 16, alpha(Brand, .14)); text(x, 'Recommended', R - 42 - w, t + 20, 200, o); }
    tick(x, R - 28, t + h / 2, m.id === on);
  }));
});

/** WatchButtonsScreen.kt, one button of the watch and what it does. at: where it is, in degrees from the right. */
export const drawButton = (x, { title, at, all, on, press }) => page(x, title, (hits, y) => {
  const r = 168 * .36, w = 168 * .07, cx = W / 2, cy = y + 28 + 84; ring(x, cx, cy, r, w, Muted);
  for (const a of all) { const q = a * Math.PI / 180, dx = Math.cos(q), dy = Math.sin(q), far = r + w * 1.5, s = r * .16; x.strokeStyle = a === at ? Brand : Muted; x.lineWidth = w * 1.3; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx + dx * far + dy * s, cy + dy * far - dx * s); x.lineTo(cx + dx * far - dy * s, cy + dy * far + dx * s); x.stroke(); }
  y += 28 + 168 + 28;
  const rows = [['talk', 'Talk', 'Press to talk, press again to send'], ['replay', 'Play or stop the answer'], ['next', 'Next agent'], ['previous', 'Previous agent'], ['phone', 'Open chat on phone'], ['normal', 'Go back']], tall = q => q[2] ? 72 : 60;
  const total = rows.reduce((a, q) => a + tall(q), rows.length - 1); round(x, L, y, IN, total, 20, Card);
  clipped(x, p => p.roundRect(L, y, IN, total, 20), () => { for (const [i, q] of rows.entries()) {
    const h = tall(q); if (i) { x.fillStyle = Hairline; x.fillRect(L + 56, y, IN - 56, 1); y += 1; }
    lit(x, hits, q[0], press, y, h); tick(x, L + 28, y + h / 2, q[0] === on);
    text(x, q[1], L + 56, y + (q[2] ? 14 : 19), 240, type(17, { line: 22, weight: 500 })); if (q[2]) text(x, q[2], L + 56, y + 37, 250, type(14, { line: 20, color: Muted })); y += h;
  } });
});

/** AiWidget.kt on a flip phone's cover: a stack of cards. page: which one is on top, a swipe up brings the next. cards: { inbox: [[agent, count, text]] } or { agent, reply, isNew } */
export const COVER = { w: 360, h: 400 };
export function drawCover(x, { cards, page: at = 0, logos, t = 0 }) {
  const { w: W, h: H } = COVER, cw = 312, ch = 256, l0 = 14, t0 = 74, hits = { card: [l0 + cw / 2, t0 + ch / 2] };
  x.save(); x.scale(x.canvas.width / W, x.canvas.width / W); x.fillStyle = '#07090C'; x.fillRect(0, 0, W, H); round(x, 6, 34, W - 12, H - 40, 30, Bg);
  const bold = (s, o) => ({ size: s, line: s * 1.2, weight: 700, color: Ink, ...o }), plain = (s, o) => ({ size: s, line: s * 1.2, color: Ink, ...o });
  const card = c => {
    round(x, 0, 0, cw, ch, 22, Card, '#39424F', 1.5);
    if (c.inbox) {
      const n = c.inbox.reduce((a, q) => a + q[1], 0); text(x, `${n} new messages`, 12, 12, cw, bold(17, { color: Brand }));
      c.inbox.forEach(([id, count, s], i) => { const y = 38 + i * 70, a = agentOf(id); badge(x, a, 34, y + 35, 44, 'idle', t, logos); text(x, count > 1 ? `${a.name} (${count})` : a.name, 66, y + 15, 230, bold(17)); text(x, s, 66, y + 37, cw - 78, plain(15, { color: '#8B95A5', lines: 1 })); });
    } else {
      const a = agentOf(c.agent); badge(x, a, 34, 34, 42, 'idle', t, logos); if (c.isNew) ring(x, 34, 34, 22, 2, a.accent);
      text(x, a.name, 66, 22, 230, bold(20)); text(x, c.reply, 12, 66, cw - 24, plain(19, { line: 23 }));
    }
  };
  const from = Math.floor(at + 1e-6), k = at - from;
  for (let i = Math.min(cards.length - 1, from + 4); i >= from; i--) {
    const d = Math.max(0, i - at), gone = i === from ? k : 0, s = 1 - d * .035, shade = Math.min(1, 4 - d);
    layer(x, Math.min(1 - gone ** 3, shade), 1, 0, 0, () => { x.translate(l0 + d * 11 + (1 - s) * cw * .9, t0 - d * 13 - gone * 250); x.scale(s, s); card(cards[i]); if (d) round(x, 0, 0, cw, ch, 22, `rgba(14,17,22,${.25 * Math.min(1, d)})`); });
  }
  x.restore(); return spotsOf(hits, W, H);
}

/** TalkActivity.kt on the cover: one agent, and hold to talk. */
export function drawCoverTalk(x, { agent, words, listening, level = 0, logos, t = 0 }) {
  const { w: W, h: H } = COVER, a = agentOf(agent), hits = { talk: [W / 2, 318] };
  x.save(); x.scale(x.canvas.width / W, x.canvas.width / W); x.fillStyle = Bg; x.fillRect(0, 0, W, H);
  badge(x, a, W / 2, 84, 70, listening ? 'listening' : 'idle', t, logos); ring(x, W / 2, 84, 38 + (listening ? level * 5 : 0), 2.5 + (listening ? 2 * level : 0), a.accent);
  const o = { size: 21, line: 28, color: Ink, align: 'center', spacing: .4 }; text(x, words, 32, 205 - heightOf(x, words, o, W - 64) / 2, W - 64, o);
  icon(x, 'micSolid', W / 2 - 58, 318, 18, a.accent); label(x, listening ? 'Let go to send' : 'Hold to talk', W / 2 + 10, 318, { size: 16, line: 20, color: listening ? a.accent : Muted, spacing: .4 });
  x.restore(); return spotsOf(hits, W, H);
}
