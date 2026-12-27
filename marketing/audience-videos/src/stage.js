// The shapes, moving words and colors come from ../../short-videos. Added here: things to draw with, and a closing card with a line of its own.
import { makeStage as make, INK, YEL, ease, out, part } from '../../short-videos/src/stage.js';
export * from '../../short-videos/src/stage.js';

/** 0 to 1 as something comes in at `a`, and back to 0 as it goes at `b`. */
export const during = (t, a, b, d = .4) => ease(part(t, a, d)) * (1 - ease(part(t, b, d)));

export function makeStage(shape, icon) {
  const S = make(shape, icon), { g, W, H, R } = S;
  S.tall = shape === 'tall'; S.wide = shape === 'wide';
  /** Something drawn around 0, 0, in its own place, size and angle. */
  S.at = (x, y, k, draw, turn = 0, a = 1) => { if (k <= .001 || a <= 0) return; g.save(); g.globalAlpha = Math.min(1, a); g.translate(x, y); g.rotate(turn); g.scale(k, k); draw(g); g.restore(); };
  S.box = (x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  S.say = (str, x, y, size, { col = INK, weight = 700, align = 'center', font = '"Inter Display",Inter,sans-serif' } = {}) => { g.font = `${weight} ${size}px ${font}`; g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(str, x, y); };
  /** The closing card. `line` is the one thing this audience should remember. */
  S.close = (t, at, line, note = 'Early test version, tried on Galaxy watches.') => {
    if (t < at - .3) return; const k = part(t, at - .3, .4); if (k < 1) S.disc(W / 2, H / 2, R * 1.75 * ease(k), YEL); else S.fill(YEL);
    const u = t - at, s = S.wide ? 180 : S.tall ? 230 : 170, y = H / 2 - s * (S.tall ? 1.25 : 1.15), o = { x: W / 2, w: W * .86, align: 'center', valign: 'top' };
    S.icon(W / 2, y, s, part(u, 0, .4));
    let b = S.lines([['OpenComs', .1, { col: INK }]], u, { ...o, y: y + s * .64 });
    b = S.lines(line.map((l, i) => [l, .4 + i * .2, { col: INK, weight: 700 }]), u, { ...o, y: b + 12, size: S.size * .5, lead: 1.12 });
    S.lines([['Open source, for Android and Wear OS.', .8, { col: '#0D1117C0', weight: 500 }], ['Your agents run on your computer.', .9, { col: '#0D1117C0', weight: 500 }], [note, 1, { col: '#0D1117C0', weight: 500 }]], u, { ...o, y: b + 26, size: S.sub * .74, step: .02, lead: 1.3 });
  };
  return S;
}
