// "One command. One scan." The whole setup of the first agent.
import { INK, WHT, YEL, SKY, COR, back, clamp, ease, mix, out, part } from '../stage.js';
const CMD = 'npx opencoms', SCAN = 3.15, DONE = 4.5;
export default {
  id: 'setup', dur: 8, end: 6.4,
  sounds: [[0, 'whoosh'], [.7, 'keys', 1], [1.95, 'pop'], [2.3, 'whoosh'], [SCAN, 'tone'], [DONE, 'chord']],
  draw(t, S, D) {
    const side = S.name !== 'tall', b = ease(part(t, 2.25, .6)), g = S.g;
    S.fill(SKY); S.glow(S.W / 2, S.H * .6, S.R, '#FFFFFF66');
    const inn = back(part(t, -.25, .6), 1), base = S.name === 'wide' ? { x: 960, y: 670, s: 960 } : S.name === 'square' ? { x: 540, y: 690, s: 900 } : { x: 540, y: 960, s: 980 };
    const to = S.name === 'wide' ? { x: 640, y: 680, s: 840 } : S.name === 'square' ? { x: 350, y: 660, s: 660 } : { x: 540, y: 740, s: 780 };
    const lx = mix(base.x, to.x, b), ly = mix(base.y, to.y, b), ls = mix(base.s, to.s, b);
    S.shadow(lx, ly + ls * .33, ls * .62 * inn, .25);
    const l = D.laptop(); l.place(lx, mix(S.H + ls, ly, inn), ls, .26, mix(0, side ? .32 : 0, b) + Math.sin(t * 1.3) * .03, 0);
    const n = Math.floor(clamp((t - .7) / 1) * CMD.length); l.screen(A => A.terminal(CMD.slice(0, n), t < 1.8 && Math.floor(t * 5) % 2 === 0, back(part(t, 1.9, .35))));
    const ph = D.phone(), k = back(part(t, 2.3, .6), 1), spin = ease(part(t, DONE - .2, .55));
    const px = S.name === 'wide' ? 1360 : S.name === 'square' ? 790 : 540, py = S.name === 'wide' ? 650 : S.name === 'square' ? 660 : 1330, ps = S.name === 'wide' ? 780 : S.name === 'square' ? 740 : 900;
    if (k > 0) ph.place(side ? mix(S.W + ps, px, k) : px, side ? py : mix(S.H + ps, py, k), ps, .03, (side ? -.3 : -.12) + spin * Math.PI * 2 + Math.sin(t * 1.8) * .05, side ? .03 : 0);
    ph.screen(A => spin < .5 ? A.scan(ease(part(t, 2.7, .5))) : A.connected(part(t, DONE, .8)));
    return () => {
      const o = S.name === 'wide' ? { x: 960, y: 60, align: 'center', valign: 'top', w: 1500, size: 118 } : {};
      S.lines([['One command.', .3, { col: INK, out: 2.2 }]], t, o); S.lines([['One scan.', 2.35, { col: INK, out: DONE - .1 }]], t, o); S.lines([["You're connected.", DONE + .1, { col: INK }]], t, o);
      if (t > DONE) S.confetti(px, py, t, DONE + .15, 70, [COR, WHT, YEL, INK], S.d * 1.6, 70);
    };
  },
};
