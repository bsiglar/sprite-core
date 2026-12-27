// "Go do something else." The sky passes, then the agent's message arrives.
import { INK, WHT, YEL, back, ease, mix, out, part } from '../stage.js';
const HIT = 4, STOPS = [[0, [92, 195, 245], [201, 236, 255]], [1.4, [92, 195, 245], [201, 236, 255]], [2.4, [240, 122, 84], [255, 208, 122]], [3.3, [38, 40, 92], [122, 72, 130]], [4, [10, 14, 34], [38, 46, 92]], [99, [10, 14, 34], [38, 46, 92]]];
const sky = (t, i) => { const j = STOPS.findIndex(s => s[0] > t), a = STOPS[j - 1], b = STOPS[j], k = (t - a[0]) / (b[0] - a[0]); return `rgb(${a[i].map((v, n) => Math.round(mix(v, b[i][n], k)))})`; };
export default {
  id: 'inbox', dur: 9, end: 7.4,
  sounds: [[0, 'whoosh'], [1.4, 'rise', 2.5], [HIT, 'buzz'], [HIT + .05, 'bell'], [HIT + 1, 'bell']],
  draw(t, S, D) {
    const { g, W, H } = S, q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, sky(t, 1)); q.addColorStop(1, sky(t, 2)); g.fillStyle = q; g.fillRect(0, 0, W, H);
    const dark = part(t, 3, .9); if (dark) for (let i = 0; i < 70; i++) S.disc((Math.sin(i * 91.7) * .5 + .5) * W, (Math.sin(i * 47.3) * .5 + .5) * H, 1.5 + i % 3, WHT, dark * (.35 + .4 * Math.sin(t * 2 + i) ** 2));
    // The sun sets behind the phone while the moon comes up.
    const arc = (k, c, r) => { const a = Math.PI * (1 - k), x = W / 2 - Math.cos(Math.PI * k) * W * .52, y = H * .98 - Math.sin(a) * H * .82; S.glow(x, y, r * 3.4, c + '66'); S.disc(x, y, r, c); };
    if (t < 3.4) arc(mix(.36, 1.12, ease(part(t, 1, 2.3))), '#FFE27A', S.d * .13); if (t > 2.6) arc(mix(-.1, S.name === 'wide' ? .38 : .27, out(part(t, 2.6, 2))), '#EEF2FF', S.d * .085);
    const inn = back(part(t, -.25, .6), 1), buzz = t > HIT && t < HIT + .3 ? 1 : 0, ph = D.phone();
    // Closer when the message comes, so it can be read.
    const near = ease(part(t, HIT + .05, .8)), size = S.p * mix(1, S.name === 'tall' ? 1.4 : 1.6, near), at = S.cy + near * size * .25;
    ph.place(S.cx + buzz * Math.sin(t * 95) * 8, mix(H + S.p, at, inn) + Math.sin(t * 1.8) * 6, size, .04, -.38 + ease(part(t, .6, 4)) * .56 + Math.sin(t) * .03, buzz * Math.sin(t * 80) * .02);
    ph.screen(A => t < HIT - .05 ? A.job(out(part(t, .7, .35)), false, t) : A.inbox(part(t, HIT - .05, .22), out(part(t, HIT + .1, .4)), out(part(t, HIT + 1, .4)), t));
    return () => {
      S.lines([['Give it a big job.', .3, { col: t < 1.8 ? INK : WHT, out: 1.75 }]], t);
      S.lines([['Go live your life.', 1.85, { out: HIT - .1 }]], t);
      S.lines([['It messages you', HIT + .15, { size: .95 }], ["when it's done.", HIT + .5, { col: YEL, size: .95 }]], t);
    };
  },
};
