// For people who wear a Wear OS watch and use Claude, ChatGPT or Grok. The watch does what it always did, then more.
import { strokes } from '../../../kit/kit.js';
import { INK, WHT, YEL, back, during, ease, mix, out, part, spring } from '../stage.js';
import { BACK } from '../screens.js';
const TALK = [{ hold: 7.6, from: 8, len: 2.31, ask: 'How do I say good morning in Japanese?', let: 10.4, at: 11.1, reply: 'Say “ohayo gozaimasu.” With friends, just “ohayo.”' }];
const floods = [[4, BACK.claude], [5.05, BACK.chatgpt], [5.95, BACK.grok]];
export default {
  id: 'wear', slug: 'for-watch-owners', dur: 18, end: 15,
  look: { model: 'classic', metal: 'silver', band: '#20252D' },
  line: ['Your AI agents,', 'on your Wear OS watch.'],
  voices: [[0, 8], [1, 11.15]],
  sounds: [[0, 'whoosh'], [2, 'scroll'], [4, 'chord'], [5.05, 'click', 1], [5.95, 'click', 3], [7.6, 'press'], [10.4, 'release'], [11, 'tone']],
  draw(t, S, D) {
    S.fill(YEL); for (const [at, c] of floods) if (t >= at) S.flood(at === 4 ? YEL : floods[floods.findIndex(f => f[0] === at) - 1][1], c, part(t, at, .5));
    const hold = t > 7.6 && t < 10.4, says = t > 11.1 && t < 14.6;
    if (hold || says) for (let i = 0; i < 4; i++) { const q = (t * (hold ? 1.1 : .8) + i / 4) % 1; S.ring(S.cx, S.cy, S.d * (.5 + q * .6), (1 - q) * .55, hold ? WHT : YEL, 11); }
    const w = D.watch(), inn = back(part(t, -.25, .6), 1.1), push = hold ? .97 : 1;
    w.place(S.cx, mix(-S.d, S.cy, inn), S.d * push * mix(1, 1.05, spring(part(t, 4, .7)) * (1 - part(t, 4.7, .3))), .08 + Math.sin(t * 1.7) * .03, .35 - ease(part(t, .3, 3)) * .5 + ease(part(t, 7, 3)) * .22 + Math.sin(t * 1.2) * .04, (1 - out(part(t, -.25, .6))) * .5);
    const s = strokes(t - 4.4, { count: 2, by: .8 });
    w.dial(s.dial);
    w.screen(A => t < 4 ? A.clock(t, ease(part(t, 2.1, 1.3)), ease(part(t, 1.85, .3))) : t < 7.5 ? A.faces(s.dial / .8) : A.talk(t, 'grok', TALK));
    if (t < 7) w.twist(s, during(t, 4, 6.3)); else w.tap([.6, .8], during(t, 7.1, 10.45), hold);
    return () => {
      S.lines([['Your watch', .25, { col: INK, out: 1.75 }], ['tells the time.', .45, { col: INK, out: 1.75 }]], t);
      S.lines([['It counts', 1.95, { col: INK, out: 3.75 }], ['your steps.', 2.1, { col: INK, out: 3.75 }]], t);
      S.lines([['Now it talks', 4.1, { out: 7.1 }], ['to your AIs.', 4.3, { out: 7.1 }]], t);
      S.lines([['Hold it.', 7.5, { out: 10.6 }], ['Ask.', 8, { col: YEL, out: 10.6 }]], t);
      S.lines([['It answers', 11, {}], ['out loud.', 11.2, { col: YEL }]], t);
    };
  },
};
