// For people whose hands are busy: a cook with dough on them. One finger is all it takes.
import { COR, INK, WHT, YEL, back, during, ease, mix, out, part, rnd } from '../stage.js';
import { dough, lemon, milk, pin, timer } from '../props.js';
const TALK = [{ hold: 6.4, from: 6.8, len: 2.23, ask: "I'm out of buttermilk. What can I use?", let: 9.1, at: 9.8, reply: 'Add a tablespoon of lemon juice to a cup of milk. Wait five minutes.' }], SPLAT = [[1, -.1, -.22, 1.1], [1.5, .12, .02, 1.35], [2, -.12, .24, 1.2], [2.5, .1, -.36, .9]];
const TABLE = '#E9B872';
export default {
  id: 'hands', slug: 'for-cooks', dur: 17.5, end: 14.5,
  look: { model: 'slim', metal: 'gold', band: '#EC7F62' },
  line: ['Hands full?', 'One finger is enough.'],
  voices: [[0, 6.8], [1, 9.85]],
  sounds: [[0, 'whoosh'], ...SPLAT.map(s => [s[0], 'splat']), [3.5, 'whoosh'], [4, 'pop'], [6.4, 'press'], [9.1, 'release'], [9.7, 'tone'], [10.4, 'pop'], [11.2, 'pop'], [12.4, 'pop']],
  draw(t, S, D) {
    const { g, W, H } = S, k = Math.max(S.tall ? 1 : .8, .5);
    S.flood(TABLE, '#3BA99C', t < 4 ? 0 : part(t, 4, .5));
    if (t < 4) {
      for (let i = 0; i < 7; i++) S.box(0, H * i / 7, W, 5, 0, '#D9A35A'); for (let i = 0; i < 140; i++) S.disc(rnd(i) * W, rnd(i + 200) * H, 2 + rnd(i + 400) * 6, WHT, .55);
      S.at(S.wide ? 420 : S.tall ? 250 : 170, S.wide ? 900 : S.tall ? 1690 : 960, k * 1.05, pin, -.35);
    }
    const hold = t > 6.4 && t < 9.1, says = t > 9.8 && t < 13.8;
    if (hold || says) for (let i = 0; i < 4; i++) { const q = (t * (hold ? 1.1 : .8) + i / 4) % 1; S.ring(S.cx, S.cy, S.d * (.5 + q * .6), (1 - q) * .5, hold ? WHT : YEL, 11); }
    const px = S.cx, py = S.cy, ps = S.p, off = ease(part(t, 3.45, .5)), slide = off * W;
    if (t < 4) { const ph = D.phone(); ph.place(px + slide, mix(H + ps, py, back(part(t, -.25, .6), 1)), ps, -.1, .08, .14 + off * .5); ph.screen(A => A.phone({ screen: 'home', t, agent: 'claude', chat: [] })); }
    else {
      const w = D.watch(), inn = back(part(t, 4, .6), 1.1);
      w.place(S.cx, mix(-S.d, S.cy, inn), S.d * (hold ? .97 : 1), .08 + Math.sin(t * 1.7) * .03, .3 - ease(part(t, 4.2, 3)) * .42 + Math.sin(t * 1.3) * .05, (1 - out(part(t, 4, .6))) * .5);
      w.screen(A => A.talk(t, 'claude', TALK)); w.tap([.6, .8], during(t, 5.6, 9.15), hold);
    }
    return () => {
      if (t < 4) for (const [at, x, y, z] of SPLAT) { const q = part(t, at, .16); if (q) S.at(px + x * ps + slide, py + y * ps, z * k * mix(2.2, 1, out(q)), dough(at * 7), .14); }
      const things = S.wide ? [[W * .56, 215], [W * .9, 215], [W * .9, 890]] : S.tall ? [[150, 690], [930, 690], [150, 1590]] : [[105, 520], [975, 520], [105, 930]], z = S.tall ? .92 : S.wide ? .95 : .6;
      [[10.4, lemon, -.2], [11.2, milk, .1], [12.4, timer(ease(part(t, 12.5, 1.6)), '5 min'), 0]].forEach(([at, draw, a], n) => { const q = back(part(t, at, .4), 1.8); S.at(...things[n], q * z, draw, a + Math.sin(t * 3 + n) * .07); });
      S.lines([['Dough on', .2, { col: INK, out: 2 }], ['your hands?', .35, { col: INK, out: 2 }]], t);
      S.lines([['Leave the phone', 2.2, { col: INK, out: 3.7 }], ['alone.', 2.4, { col: INK, out: 3.7 }]], t);
      S.lines([['One clean finger', 4.3, { out: 6.5 }], ['is enough.', 4.5, { col: YEL, out: 6.5 }]], t);
      S.lines([['Hold. Ask.', 6.6, { out: 9.4 }]], t);
      S.lines([['It answers', 9.75], ['out loud.', 9.95, { col: YEL }]], t);
    };
  },
};
