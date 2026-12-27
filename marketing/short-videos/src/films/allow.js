// "It asks first." An agent wants to send an email, one tap says yes.
import { GRN, INK, WHT, YEL, back, clamp, ease, held, mix, out, part, spring } from '../stage.js';
const TAP = 3.75;
export default {
  id: 'allow', dur: 8, end: 6.4,
  sounds: [[0, 'whoosh'], [.7, 'buzz'], [1.05, 'buzz'], [2.1, 'scroll'], [TAP, 'press'], [TAP + .1, 'chord'], [TAP + .25, 'whoosh']],
  draw(t, S, D) {
    const ok = t >= TAP + .08, u = t - TAP - .08; S.flood(INK, GRN, ok ? part(u, 0, .45) : 0); if (!ok) S.glow(S.cx, S.cy, S.d * 1.2, '#5A4310FF');
    const buzz = (t > .7 && t < .95) || (t > 1.05 && t < 1.3) ? 1 : 0;
    if (buzz) for (const s of [0, Math.PI]) for (let i = 0; i < 3; i++) { S.g.strokeStyle = YEL; S.g.globalAlpha = .45 + .5 * Math.abs(Math.sin(t * 50 + i)); S.g.lineWidth = 11; S.g.lineCap = 'round'; S.g.beginPath(); S.g.arc(S.cx, S.cy, S.d * (.6 + i * .06), s - .32, s + .32); S.g.stroke(); S.g.globalAlpha = 1; }
    if (ok) for (let i = 0; i < 3; i++) { const q = part(u, i * .1, .7); S.ring(S.cx, S.cy, S.d * (.45 + q * .8), (1 - q) * .8, WHT, 16 * (1 - q) + 2); }
    const inn = back(part(t, -.25, .55), 1.1), push = t > TAP - .08 && !ok ? .965 : ok ? mix(.965, 1, spring(part(u, 0, .7))) : 1;
    S.shadow(S.cx, S.cy + S.d * .66, S.d * .5 * inn, .4);
    const w = D.watch('allow');
    w.place(S.cx + buzz * Math.sin(t * 95) * 9, mix(S.H + S.d, S.cy, inn), S.d * push, .08 + Math.sin(t * 1.9) * .03, -.22 + ease(part(t, 1, 3)) * .34, buzz * Math.sin(t * 80) * .025);
    const scroll = ease(part(t, 2.1, .9)); w.dial(scroll * 1.6);
    w.screen(A => A.approval(scroll, part(t, TAP - .08, .08) * (1 - part(t, TAP + .2, .25)), part(t, .6, .25) * (1 - part(t, TAP + .45, .3))));
    const near = held(t, TAP - .2, TAP + .15, .6, .5); if (near > 0) w.tap('allow', near, held(t, TAP - .05, TAP + .08, .22));
    return () => {
      S.lines([['Your agent wants', .75, { size: .86, out: 2.5 }], ['to send an email.', .95, { size: .86, col: YEL, out: 2.5 }]], t);
      S.lines([['It asks first.', 2.75, { out: TAP + .05 }]], t);
      S.lines([['You say yes.', TAP + .15], ['It gets sent.', TAP + .85, { col: INK }]], t);
      if (ok) S.confetti(S.cx, S.cy, u, 0, 60, [WHT, YEL, INK], S.d * 1.7, 3);
    };
  },
};
