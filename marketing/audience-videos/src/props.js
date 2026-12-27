// Flat things around the devices: food, a street, doodles. All drawn here, all around 0, 0, about 200 pixels big.
import { INK, WHT, YEL, SKY, GRN, COR, RED } from './stage.js';

const path = (g, c, d) => { g.fillStyle = c; g.fill(new Path2D(d)); };
const line = (g, c, w, d) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(d)); };
const oval = (g, c, x, y, a, b = a, r = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); };
const box = (g, c, x, y, w, h, r = 0) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };

export const coffee = t => g => {
  for (const i of [-1, 0, 1]) { const s = Math.sin(t * 2.4 + i) * 10; line(g, '#FFFFFF90', 10, `M${i * 34} -92 q${18 + s} -22 0 -44 q${-18 + s} -22 0 -44`); }
  line(g, WHT, 22, 'M84 -30 h22 a36 36 0 0 1 0 72 h-30');
  path(g, WHT, 'M-92 -72 h184 v98 a62 62 0 0 1 -62 62 h-60 a62 62 0 0 1 -62 -62 z');
  oval(g, '#5B3A29', 0, -70, 82, 15); box(g, '#E4E7EC', -118, 100, 236, 18, 9);
};
export const lemon = g => { path(g, '#F9C513', 'M-108 6 q14 -10 22 -26 a92 78 0 0 1 172 0 q8 14 22 22 q-14 10 -22 26 a92 78 0 0 1 -172 0 q-8 -14 -22 -22 z'); oval(g, '#FFE27A', -30, -32, 34, 15, -.4); path(g, GRN, 'M88 -18 q34 -56 84 -34 q-22 48 -84 34 z'); };
export const milk = g => { path(g, '#FFFFFFB0', 'M-70 -100 h140 l-14 200 h-112 z'); path(g, WHT, 'M-64 -46 q32 14 64 0 t64 0 l-10 138 h-108 z'); line(g, WHT, 9, 'M-70 -100 h140 l-14 200 h-112 z'); };
/** A clock face, k = how much of it has passed. */
export const timer = (k, label) => g => { oval(g, WHT, 0, 0, 104); g.fillStyle = COR; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 88, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); g.fill(); oval(g, WHT, 0, 0, 62); g.fillStyle = INK; g.font = '800 50px "Inter Display"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 0, 3); };
/** A lump of dough that landed. seed changes its shape. */
export const dough = seed => g => {
  const p = (r, dx, dy, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 2, q = r * (1 + .13 * Math.sin(a * 3 + seed) + .1 * Math.sin(a * 5 + seed * 2.3)); g.lineTo(dx + Math.cos(a) * q, dy + Math.sin(a) * q); } g.fill(); };
  p(100, 5, 9, '#B98A4E60'); p(98, 0, 0, '#EFD3A0'); p(74, -10, -12, '#F7E3BB'); for (let i = 0; i < 4; i++) { const a = seed + i * 1.7; oval(g, '#EFD3A0', Math.cos(a) * 128, Math.sin(a) * 124, 9 + i * 3); }
};
export const pin = g => { box(g, '#8A5A34', -330, -16, 660, 32, 16); box(g, '#D9A066', -235, -48, 470, 96, 26); box(g, '#E9BC87', -215, -34, 430, 18, 9); };
export const bulb = t => g => {
  for (let i = 0; i < 7; i++) { const a = -Math.PI + i * Math.PI / 6, r = 128 + 8 * Math.sin(t * 8 + i); line(g, WHT, 13, `M${Math.cos(a) * r} ${Math.sin(a) * r - 20} L${Math.cos(a) * (r + 36)} ${Math.sin(a) * (r + 36) - 20}`); }
  path(g, YEL, 'M-44 74 q0 -34 -28 -58 a88 88 0 1 1 144 0 q-28 24 -28 58 z'); line(g, '#C98A00', 9, 'M-22 70 v-54 l-18 -22 M22 70 v-54 l18 -22 M-40 -6 q20 16 40 0 t40 0'); box(g, '#5B6572', -40, 82, 80, 17, 8); box(g, '#5B6572', -31, 106, 62, 17, 8);
};
export const tree = c => g => { box(g, '#7A4E2D', -13, 0, 26, 150, 8); oval(g, c, 0, -60, 92, 110); oval(g, '#FFFFFF22', -26, -90, 40, 52); };
export const cloud = g => { oval(g, WHT, -62, 12, 54, 42); oval(g, WHT, 0, -16, 72, 60); oval(g, WHT, 66, 10, 58, 44); box(g, WHT, -112, 14, 234, 42, 21); };
/** The shop. open: 0 or 1, the sign. */
export const shopFront = (t, open) => g => {
  box(g, '#C65D43', -420, -330, 840, 690, 14); box(g, '#FFE9C9', -372, -110, 480, 380, 10); box(g, '#3C2A20', 150, -110, 220, 470, 10); box(g, '#FFE9C9', 176, -84, 168, 290, 8); oval(g, YEL, 338, 236, 13);
  for (const [x, h, c] of [[-320, 120, SKY], [-230, 84, GRN], [-140, 140, '#8E6BD8'], [-40, 100, COR]]) { box(g, c, x, 270 - h, 74, h, 12); box(g, '#FFFFFF60', x + 12, 288 - h, 14, h - 40, 7); }
  box(g, '#8A3F2C', -372, 266, 480, 18, 4);
  for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? WHT : RED; g.beginPath(); g.moveTo(-450 + i * 100, -220); g.lineTo(-350 + i * 100, -220); g.lineTo(-350 + i * 100, -120); g.arc(-400 + i * 100, -120, 50, 0, Math.PI); g.fill(); }
  box(g, INK, -330, -308, 660, 72, 12); g.fillStyle = WHT; g.font = '800 50px "Inter Display"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('THE CORNER SHOP', 0, -270);
  g.save(); g.translate(260, -40); g.rotate(Math.sin(t * 2.2) * .06); line(g, INK, 5, 'M-44 0 L0 -36 L44 0'); box(g, open ? GRN : RED, -72, 0, 144, 58, 12); g.fillStyle = WHT; g.font = '800 34px "Inter Display"'; g.fillText(open ? 'OPEN' : 'CLOSED', 0, 31); g.restore();
};
/** Someone walking by. */
export const person = (c, skin, t) => g => { const s = Math.sin(t * 9) * 20; line(g, INK, 24, `M-6 96 L${-6 + s} 176 M6 96 L${6 - s} 176`); box(g, c, -40, -30, 80, 142, 36); oval(g, skin, 0, -70, 34); path(g, INK, 'M-36 -74 a36 36 0 0 1 72 0 q-36 -18 -72 0 z'); box(g, YEL, 30, 34 + s * .2, 46, 52, 8); };
export const slip = (text, c) => g => { box(g, '#00000020', -170, -56, 352, 128, 18); box(g, WHT, -176, -64, 352, 128, 18); box(g, c, -176, -64, 18, 128, [18, 0, 0, 18]); g.fillStyle = INK; g.font = '800 58px "Inter Display"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 8, 2); };
/** A pen stroke that draws itself. */
export const stroke = (d, c, w, k) => g => { const p = new Path2D(d), m = document.createElementNS('http://www.w3.org/2000/svg', 'path'); m.setAttribute('d', d); const l = m.getTotalLength(); g.save(); g.setLineDash([l, l]); g.lineDashOffset = l * (1 - k); g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; if (k > 0) g.stroke(p); g.restore(); };
export const planet = (c, bands, tilt) => g => { oval(g, c, 0, 0, 90); g.save(); g.beginPath(); g.arc(0, 0, 90, 0, 7); g.clip(); g.rotate(tilt); for (const [y, h, q] of bands) { g.fillStyle = q; g.fillRect(-100, y, 200, h); } g.restore(); g.fillStyle = '#00000018'; g.beginPath(); g.arc(0, 0, 90, -Math.PI / 2, Math.PI / 2); g.ellipse(0, 0, 40, 90, 0, Math.PI / 2, -Math.PI / 2, true); g.fill(); };
/** A small box with a lock, for the relay. */
export const relay = g => { box(g, INK, -110, -110, 220, 220, 44); path(g, YEL, 'M-52 -8 h104 a14 14 0 0 1 14 14 v52 a14 14 0 0 1 -14 14 h-104 a14 14 0 0 1 -14 -14 v-52 a14 14 0 0 1 14 -14 z'); line(g, YEL, 18, 'M-36 -8 v-22 a36 36 0 0 1 72 0 v22'); };
