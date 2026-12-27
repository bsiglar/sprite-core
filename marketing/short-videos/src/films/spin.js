// A loop: the watch keeps spinning and comes back with another agent. The last frame leads into the first.
import { WHT, ease, part } from '../stage.js';
import { AGENTS } from '../screens.js';
const STEP = 1, START = .4;
const BG = { claude: '#D9684A', chatgpt: '#0E8F6E', grok: '#4A5568', openclaw: '#C9343B', gemini: '#3E6FE0', copilot: '#5B4BC4' };
const NAME = { claude: 'Claude', chatgpt: 'ChatGPT', grok: 'Grok', openclaw: 'OpenClaw', gemini: 'Gemini', copilot: 'Copilot' };
export default {
  id: 'spin', dur: 6, loop: true,
  sounds: AGENTS.map((_, i) => [i + STEP - START, 'click', i]),
  draw(t, S, D) {
    // It starts with a watch that faces us, so the first frame is a good cover.
    const at = t / STEP + START, i = Math.floor(at) % 6, u = at % 1, a = AGENTS[i], prev = AGENTS[(i + 5) % 6];
    // The back of the watch faces us around the change, so nobody sees the screen switch.
    const spin = (u < .5 ? ease(.5 + u) - 1 : ease(u - .5)) * 2 * Math.PI;
    S.flood(BG[prev], BG[a], part(u, 0, .32)); S.glow(S.cx, S.cy, S.d * 1.1, '#FFFFFF33');
    S.shadow(S.cx, S.cy + S.d * .66, S.d * .46, .34);
    const kind = ['dial', 'talk', 'allow'][i % 3], w = D.watch(kind);
    w.place(S.cx, S.cy - Math.sin(u * Math.PI) * S.d * .02, S.d, .08, spin - .12, 0); w.dial(t * Math.PI / 3); w.screen(A => A.face(a));
    return () => {
      const o = { size: S.name === 'wide' ? 1.15 : 1.3, col: WHT };
      S.lines([[NAME[a], .02, { ...o, out: .86 }]], u, { step: 0 });
      const y = S.name === 'wide' ? 960 : S.name === 'square' ? 1030 : 500;
      if (S.name === 'square') return;
      S.icon(S.name === 'wide' ? S.tx + 38 : S.W / 2 - 160, y, 76); S.lines([['OpenComs', -1, { col: WHT }]], 0, { x: S.name === 'wide' ? S.tx + 96 : S.W / 2 - 100, y, size: 60, w: 600, align: 'left', valign: 'middle', weight: 700 });
    };
  },
};
