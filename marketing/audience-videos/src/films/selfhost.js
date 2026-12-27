// For self-hosters and open source people: where everything runs, and what they can take over.
import { GRN, INK, SKY, WHT, YEL, back, clamp, during, ease, mix, part, rnd } from '../stage.js';
import { relay } from '../props.js';
import source from '../../../../packages/relay/src/hub.ts';
const LINES = source.split('\n'), SAY = 'Any news on my build?', SIGNS = 'ab3$k9#xQ7&zR2%mW8*pL4@tY6';
/** The message as the relay sees it. */
const mixed = (s, k, t) => [...s].map((c, i) => rnd(i * 3 + 1) < k ? SIGNS[Math.floor(rnd(i + Math.floor(t * 14) * 31) * SIGNS.length)] : c).join('');
export default {
  id: 'selfhost', slug: 'for-self-hosters', dur: 18.5, end: 15.5,
  look: { model: 'classic' },
  line: ['Your computer. Your agents.', 'Your relay, if you like.'],
  sounds: [[0, 'whoosh'], [.8, 'keys', 1], [2.2, 'pop'], [2.7, 'pop'], [4, 'whoosh'], [5, 'pop'], [6.4, 'tone'], [7.9, 'chord'], [9, 'whoosh'], [9.5, 'keys', 1.6], [11.6, 'pop'], [12.5, 'whoosh'], [12.8, 'rise', 2]],
  draw(t, S, D) {
    const { W, H, g } = S, scene = t < 4 ? 0 : t < 9 ? 1 : t < 12.5 ? 2 : 3, at = [0, 4, 9, 12.5][scene], cols = [YEL, SKY, INK, GRN];
    S.flood(cols[Math.max(0, scene - 1)], cols[scene], scene ? part(t, at, .5) : 1);
    const desk = S.wide ? { x: 1410, y: 580, s: 880 } : S.tall ? { x: 540, y: 1130, s: 1010 } : { x: 540, y: 720, s: 830 }, l = D.laptop(), k = back(part(t, at - .25, .6), 1);
    const from = S.wide ? [400, 690] : S.tall ? [300, 850] : [170, 690], to = S.wide ? [1480, 700] : S.tall ? [540, 1510] : [860, 720], mid = S.wide ? [930, 730] : S.tall ? [660, 1160] : [500, 720], box = S.wide ? [930, 520] : S.tall ? [830, 930] : [500, 520];
    if (scene === 1) {
      const line = q => { const u = 1 - q; return [u * u * from[0] + 2 * u * q * (2 * mid[0] - (from[0] + to[0]) / 2) + q * q * to[0], u * u * from[1] + 2 * u * q * (2 * mid[1] - (from[1] + to[1]) / 2) + q * q * to[1]]; };
      g.setLineDash([4, 30]); g.lineDashOffset = -t * 60; g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 12; g.beginPath(); for (let i = 0; i <= 40; i++) g.lineTo(...line(i / 40 * k)); g.stroke(); g.setLineDash([]);
      const ph = D.phone(), pz = S.wide ? 660 : S.tall ? 560 : 420, lz = S.wide ? 700 : S.tall ? 700 : 520;
      ph.place(from[0], from[1] + (1 - k) * H, pz, .02, .25 + Math.sin(t) * .04, 0); ph.screen(A => A.phone({ screen: 'home', t, agent: 'claude', typing: t > 8.1, chat: [{ me: true, text: SAY, shown: clamp(part(t, 4.6, .3)) }] }));
      l.place(to[0], to[1] + (1 - k) * H, lz, .2, -.2 + Math.sin(t) * .03, 0); l.screen(A => A.job('Your computer', [['Claude', 'done', 1], ['OpenClaw', 'done', 1], [t > 7.9 ? SAY : 'Waiting', t > 7.9 ? 'busy' : 'wait', 1]], t));
      return () => {
        S.at(...box, back(part(t, 4.3, .4), 1.6) * (S.tall ? .95 : S.wide ? .95 : .7), relay);
        S.at(box[0], box[1] - (S.wide ? 150 : S.tall ? 150 : 112), part(t, 4.6, .3), () => S.say('relay', 0, 0, S.tall ? 52 : 42));
        const q = ease(part(t, 5.2, 1.2)) * .5 + ease(part(t, 6.7, 1.1)) * .5, secret = clamp(Math.min((q - .06) * 7, (.94 - q) * 7)), a = part(t, 5, .25) * (1 - part(t, 7.8, .2));
        if (a) { const [x, y] = line(q), z = S.tall ? 46 : S.wide ? 40 : 32, text = mixed(SAY, secret, t), wide = SAY.length * z * .62 + 60, cx = clamp(x, wide / 2 + 20, W - wide / 2 - 20); S.at(cx, y, .7 + .3 * back(a), () => { S.box(-wide / 2, -z, wide, z * 2, z, secret > .5 ? INK : WHT); S.say(text, 0, 2, z, { col: secret > .5 ? YEL : INK, weight: 500, font: '"Roboto Mono",monospace' }); }, 0, a); }
        S.lines([['Encrypted between', 4.2, { col: INK, out: 8.8 }], ['phone and computer.', 4.4, { col: WHT, out: 8.8 }]], t, S.wide ? { x: W / 2, y: 60, align: 'center', valign: 'top', w: 1300, size: 92 } : {});
      };
    }
    l.place(desk.x, mix(H + desk.s, desk.y, k), desk.s, .2, -.26 + ease(part(t, at, 3.5)) * .24, 0);
    l.screen(A => scene === 0 ? A.terminal([['$ npx opencoms', YEL, part(t, .8, 1)], ['Claude      linked', WHT, part(t, 2.2, .1)], ['OpenClaw    linked', WHT, part(t, 2.7, .1)]], t, 84)
      : scene === 2 ? A.terminal([['$ docker run -p 8787:8787 \\', YEL, part(t, 9.5, .9)], ['    opencoms-relay', YEL, part(t, 10.4, .6)], ['Your relay is up.', '#68D391', part(t, 11.6, .1)]], t, 78)
      : A.code(LINES, 10 + (1 - (1 - part(t, 12.6, 3)) ** 2) * 90));
    return () => {
      S.lines([['Your agents run on', .3, { col: INK, out: 3.8 }], ['your computer.', .5, { col: INK, out: 3.8 }]], t);
      S.lines([['Want your', 9.2, { out: 12.3 }], ['own relay?', 9.4, { col: YEL, out: 12.3 }], ['Run it.', 11.55, { size: .8, out: 12.3 }]], t);
      S.lines([['MIT licensed.', 12.7], ['Read all of it.', 13.4, { col: INK }]], t);
    };
  },
};
