// "Turn the dial." Each click of the dial brings the next agent, and its name fills the picture.
import { INK, WHT, back, clamp, ease, held, mix, out, part, spring } from '../stage.js';
import { AGENTS } from '../screens.js';
const CLICKS = [1.5, 2.25, 3, 3.5, 4];
const BG = { claude: '#D9684A', chatgpt: '#0E8F6E', grok: '#4A5568', openclaw: '#C9343B', gemini: '#3E6FE0', copilot: '#5B4BC4' };
const NAME = { claude: 'Claude', chatgpt: 'ChatGPT', grok: 'Grok', openclaw: 'OpenClaw', gemini: 'Gemini', copilot: 'Copilot' };
export default {
  id: 'dial', dur: 8, end: 6.4,
  sounds: [[0, 'whoosh'], ...CLICKS.map((c, i) => [c, 'click', i]), [4.8, 'chord']],
  draw(t, S, D) {
    const n = CLICKS.filter(c => t >= c).length, at = n ? CLICKS[n - 1] : -9, a = AGENTS[n], last = AGENTS[Math.max(0, n - 1)];
    const k = part(t, at, .3), turn = (n + (n ? spring(part(t, at, .45)) - 1 : 0)) * Math.PI / 12;
    S.flood(BG[last], BG[a], n ? k : 1);
    S.glow(S.cx, S.cy, S.d * 1.1, '#FFFFFF38');
    const inn = back(part(t, -.25, .6), 1.1), hit = n ? 1 + .035 * (1 - out(part(t, at, .3))) : 1;
    S.shadow(S.cx, S.cy + S.d * .66, S.d * .5 * inn, .34);
    const w = D.watch('dial');
    w.place(S.cx, mix(S.H + S.d, S.cy, inn), S.d * hit, .1 + Math.sin(t * 1.7) * .03, -.2 + Math.sin(t * 1.3) * .1, 0);
    w.dial(turn);
    w.screen(A => A.face(last, a, n ? ease(clamp((t - at) / .3)) : 1));
    // The hand takes hold of the dial and turns with every click. After the second one it reaches back for more, as nobody turns that far in one go.
    const near = held(t, 1.2, 4.6, .6), again = ease(part(t, 2.5, .42));
    if (near > 0) w.twist(turn - again * Math.PI / 6, near, held(t, 1.38, 4.4, .25) * (1 - .5 * Math.sin(Math.PI * again)));
    return () => {
      S.lines([['Turn the dial.', .25, { out: 1.4 }]], t);
      if (n && t < 4.8) S.lines([[NAME[a], at, { size: S.name === 'wide' ? 1.2 : 1.35, col: WHT }]], t, { step: 0 });
      if (t >= 4.8) S.lines([['One watch.', 4.85], ['All your agents.', 5.1, { col: INK }]], t);
    };
  },
};
