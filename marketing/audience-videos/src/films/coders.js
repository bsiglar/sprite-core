// For people who run coding agents: the agent stopped to ask while they were away.
import { COR, GRN, INK, SKY, WHT, YEL, back, clamp, during, ease, mix, out, part, spring } from '../stage.js';
import { coffee } from '../props.js';
const TAP = 8.5, ASK = { from: 'Claude', title: 'Run a command', about: 'Run the tests', text: 'npm test' };
const list = (t, tests) => [['Find the bug', 'done', part(t, .3, .3)], ['Write the fix', 'done', part(t, .8, .3)], ['Run the tests', tests, part(t, 1.3, .3)], ...(tests === 'done' ? [['Tell you', 'done', part(t, 11.2, .3)]] : [])];
export default {
  id: 'coders', slug: 'for-coders', dur: 19, end: 16,
  look: { model: 'pebble', metal: 'graphite', band: '#17181A' },
  line: ['Your agents ask.', 'You say yes from your wrist.'],
  sounds: [[0, 'whoosh'], [.3, 'pop'], [.8, 'pop'], [1.3, 'buzz'], [4, 'whoosh'], [5, 'buzz'], [5.35, 'buzz'], [6.6, 'scroll'], [TAP, 'press'], [TAP + .1, 'chord'], [10, 'whoosh'], [10.7, 'pop'], [11.2, 'pop'], [12, 'whoosh'], [13, 'bell']],
  draw(t, S, D) {
    const ok = t >= TAP + .08, u = t - TAP - .08, desk = S.wide ? { x: 1410, y: 560, s: 880 } : S.tall ? { x: 540, y: 1120, s: 1000 } : { x: 540, y: 700, s: 820 };
    if (t < 4) S.fill(INK), S.glow(desk.x, desk.y, desk.s, part(t, 1.3, .3) ? '#5A3A10FF' : '#143049FF');
    else if (t < 10) S.flood(t < 4.6 ? INK : COR, ok ? GRN : COR, ok ? part(u, 0, .45) : part(t, 4, .5));
    else S.flood(t < 12 ? GRN : INK, t < 12 ? INK : SKY, part(t, t < 12 ? 10 : 12, .5));
    if (t < 4 || (t >= 10 && t < 12)) {
      const l = D.laptop(), k = t < 4 ? back(part(t, -.25, .6), 1) : back(part(t, 9.8, .5), 1), gone = ease(part(t, 3.75, .3));
      l.place(desk.x, mix(S.H + desk.s, desk.y, k) + gone * 300, desk.s * mix(1, 1.08, ease(part(t, 1.3, 2.4))), .2, -.24 + ease(part(t, 0, 3.8)) * .2 + Math.sin(t) * .02, 0);
      l.screen(A => A.job('Fix the login bug', list(t, t < 4 ? 'wait' : t < 10.7 ? 'busy' : 'done'), t));
    } else if (t < 10) {
      const buzz = (t > 5 && t < 5.25) || (t > 5.35 && t < 5.6) ? 1 : 0, inn = back(part(t, 3.8, .55), 1.1);
      if (buzz) for (const s of [0, Math.PI]) for (let i = 0; i < 3; i++) { S.g.strokeStyle = YEL; S.g.lineWidth = 11; S.g.lineCap = 'round'; S.g.beginPath(); S.g.arc(S.cx, S.cy, S.d * (.6 + i * .06), s - .32, s + .32); S.g.stroke(); }
      if (ok) for (let i = 0; i < 3; i++) { const q = part(u, i * .1, .7); S.ring(S.cx, S.cy, S.d * (.45 + q * .8), (1 - q) * .8, WHT, 16 * (1 - q) + 2); }
      const cup = during(t, 4.15, 6.3, .45); if (cup) S.at(S.wide ? 250 : S.tall ? 185 : 130, (S.wide ? 930 : S.tall ? 700 : 480) + (1 - cup) * 200, cup * (S.wide ? .95 : S.tall ? 1.05 : .75), coffee(t), 0, cup);
      const w = D.watch(), press = t > TAP - .08 && !ok ? .965 : ok ? mix(.965, 1, spring(part(u, 0, .7))) : 1, scroll = ease(part(t, 6.6, .9));
      w.place(S.cx + buzz * Math.sin(t * 95) * 9, mix(S.H + S.d, S.cy, inn), S.d * press, .08 + Math.sin(t * 1.9) * .03, -.24 + ease(part(t, 4.6, 3)) * .32, buzz * Math.sin(t * 80) * .025);
      w.dial(scroll * 1.6);
      w.screen(A => A.ask('claude', { ...ASK, scroll, shown: part(t, 5, .25) * (1 - part(t, TAP + .4, .3)) }, part(t, TAP - .08, .08) * (1 - part(t, TAP + .2, .25)), t));
      w.tap('allow', during(t, 7.6, TAP + .15), t > TAP - .08 && !ok);
    } else {
      const ph = D.phone(), k = back(part(t, 11.75, .6), 1), near = ease(part(t, 13, .8)), size = S.p * mix(1, 1.42, near);
      ph.place(S.cx, mix(S.H + S.p, S.cy + near * size * .22, k), size, .03, -.36 + ease(part(t, 12, 3)) * .46, 0);
      ph.screen(A => A.phone({ screen: 'inbox', t, days: [{ day: 'Today', mail: [{ agent: 'claude', text: 'Fixed the login bug. All tests pass.', time: '12:14 PM', shown: out(part(t, 13, .4)) }] }, { day: 'Yesterday', mail: [{ agent: 'openclaw', text: 'Backups ran fine this week.', time: '6:12 PM', read: true }] }].map(d => ({ ...d, mail: d.mail.filter(m => (m.shown ?? 1) > .05) })).filter(d => d.mail.length) }));
    }
    return () => {
      const e = { out: 3.75 };
      S.lines([['Your coding agent', .2, e], ['stopped to ask.', 1.3, { ...e, col: YEL }]], t);
      S.lines([['You went', 4.2, { out: 6.3 }], ['for coffee.', 4.35, { out: 6.3 }]], t);
      S.lines([['Say yes', 6.6, { out: TAP + .05 }], ['from here.', 6.75, { col: INK, out: TAP + .05 }]], t);
      S.lines([['Allowed.', TAP + .15, { out: 9.8, size: 1.2 }]], t);
      S.lines([['Back to work.', 10.15, { out: 11.8 }]], t);
      S.lines([['It tells you', 12.3, { col: INK }], ["when it's done.", 12.9, { col: WHT }]], t);
      if (ok && t < 10) S.confetti(S.cx, S.cy, u, 0, 60, [WHT, YEL, INK], S.d * 1.7, 3);
    };
  },
};
