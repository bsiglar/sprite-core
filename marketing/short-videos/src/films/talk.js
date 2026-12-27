// "Hold. Ask. Let go." One question and its answer, as fast as it feels.
import { COR, INK, WHT, YEL, back, clamp, ease, held, mix, out, part, spring } from '../stage.js';
/** `plain` shows no agent: the watch wakes from its clock, and no logo or letter appears. */
const talk = (id, Q, R, plain) => ({
  id, dur: 9, end: 7.4,
  sounds: [[0, 'whoosh'], [.9, 'press'], [3, 'release'], [3.9, 'chord'], [4, 'voice', 2.8]],
  draw(t, S, D) {
    const hold = t >= .9 && t < 3, talk = t >= 3.9 && t < 6.9, level = hold ? .35 + .65 * Math.abs(Math.sin(t * 9) * Math.cos(t * 5.3)) : 0;
    S.fill(INK); S.glow(S.cx, S.cy, S.d * 1.25, talk || t > 6.9 ? '#6B5410FF' : '#6B3A2BFF');
    if (hold) for (let i = 0; i < 4; i++) { const q = ((t - .9) * 1.1 + i / 4) % 1; S.ring(S.cx, S.cy, S.d * (.5 + q * .55), (1 - q) * .7 * part(t, .9, .3), COR, 9); }
    if (talk) for (let i = 0; i < 4; i++) { const q = ((t - 3.9) * .9 + i / 4) % 1; S.ring(S.cx, S.cy, S.d * (.5 + q * .7), (1 - q) * .55 * part(t, 3.9, .3), YEL, 14 * (1 - q) + 3); }
    const inn = back(part(t, -.25, .6), 1.1), push = t < .9 ? 1 : hold ? 1 - .035 * out(part(t, .9, .15)) : mix(.965, 1, spring(part(t, 3, .6)));
    const w = D.watch('talk'), me = { agent: 'claude', said: Q, whole: true };
    w.place(S.cx, mix(-S.d, S.cy, inn), S.d * push, .07 + Math.sin(t * 1.8) * .04, .3 - ease(part(t, .4, 2.4)) * .5 + Math.sin(t * 1.3) * .05, (1 - out(part(t, -.25, .6))) * .6);
    // Whole words appear, the way speech is heard.
    const n = Math.round(clamp((t - 1.3) / 1.4) * Q.length), said = n >= Q.length ? n : Q.lastIndexOf(' ', n) + 1;
    w.screen(A => plain && t < 3.9 ? A.watch(t < .9 ? { asleep: { time: '10:09 AM' } } : { pages: [{ ...me, stage: 'you', listening: true, level, saidShown: said, released: t >= 3 }] }) : plain ? A.watch({ pages: [{ ...me, stage: 'reply', from: 'you', k: part(t, 3.9, .35), reply: R }] }) : t < .9 ? A.face('claude') : t < 1.45 ? A.listening('claude', level) : t < 3 ? A.you('claude', Q, said, level, part(t, 1.45, .35)) : t < 3.9 ? A.thinking('claude', Q, t) : A.reply('claude', R, Q, part(t, 3.9, .35)));
    const near = held(t, .75, 3.1, .55); if (near > 0) w.tap([.62, .74], near, held(t, .9, 3, .22));
    return () => {
      const big = { size: S.name === 'wide' ? 1.15 : 1 };
      if (S.name === 'wide') S.lines([['Hold.', .85, { ...big, out: 6.1 }], ['Ask.', 1.4, { ...big, col: COR, out: 6.1 }], ['Let go.', 2.95, { ...big, out: 6.1 }]], t);
      else { S.lines([['Hold.', .85, { size: 1.35, out: 1.3 }]], t); S.lines([['Ask.', 1.4, { size: 1.35, col: COR, out: 2.85 }]], t); S.lines([['Let go.', 2.95, { size: 1.35, out: 3.8 }]], t); S.lines([['It answers', 3.95, { out: 6.1 }], ['out loud.', 4.15, { col: YEL, out: 6.1 }]], t); }
      S.lines([['No typing.', 6.2], ['No phone in hand.', 6.45, { col: YEL }]], t);
      if (S.name === 'wide' ? hold || talk : S.name === 'tall' && talk) S.wave(S.name === 'wide' ? S.tx + 240 : S.W / 2, S.name === 'wide' ? 880 : 1610, t, talk ? YEL : COR, S.d * .14 * (talk ? 1 : level + .3));
    };
  },
});
export default talk('talk', "What's left on my calendar today?", 'Two things left today: a dentist visit at 3, and dinner with Sam at 7.');
/** For posts that may show no company's logo or name. */
export const todo = talk('todo', "What's left on my to-do list?", 'Two things: finish the slides, and call Sam back.', true);
