// "Tap. It's recording." The recorder on the watch, with a highlight. Marked as experimental, because it is.
import { INK, RED, WHT, YEL, back, clamp, ease, held, mix, out, part, spring } from '../stage.js';
const GO = 1.35, MARK = 3.6;
export default {
  id: 'record', dur: 8, end: 6.4, note: 'The recorder is experimental. Early test version.',
  sounds: [[0, 'whoosh'], [GO, 'press'], [GO + .1, 'tone'], [MARK, 'press'], [MARK + .05, 'chord']],
  draw(t, S, D) {
    const on = t >= GO; S.flood(INK, '#A9252B', on ? part(t, GO, .5) : 0); if (!on) S.glow(S.cx, S.cy, S.d * 1.1, '#5A1D22FF');
    if (on) for (let i = 0; i < 3; i++) { const q = ((t - GO) * .7 + i / 3) % 1; S.ring(S.cx, S.cy, S.d * (.5 + q * .6), (1 - q) * .4, WHT, 7); }
    const inn = back(part(t, -.25, .55), 1.1), touch = (t > GO - .1 && t < GO + .05) || (t > MARK - .1 && t < MARK + .05);
    const push = touch ? .97 : t > MARK ? mix(.97, 1, spring(part(t, MARK + .05, .6))) : on ? mix(.97, 1, spring(part(t, GO + .05, .6))) : 1;
    S.shadow(S.cx, S.cy + S.d * .66, S.d * .5 * inn, .4);
    const w = D.watch('record');
    w.place(S.cx, mix(S.H + S.d, S.cy, inn), S.d * push, .08 + Math.sin(t * 1.7) * .03, .26 - ease(part(t, .5, 4.5)) * .46, 0);
    // Time runs faster than it does, so a meeting fits.
    const secs = t < GO ? 0 : t < 2.4 ? t - GO : 1 + ease(part(t, 2.4, 3.4)) * 2540;
    w.screen(A => on ? A.recording(secs, t >= MARK ? 1 : 0, part(t, MARK - .1, .1) * (1 - part(t, MARK + .15, .2)), 0) : A.record(part(t, GO - .1, .1)));
    const first = held(t, GO - .2, GO + .12, .6, .5), second = held(t, MARK - .2, MARK + .15, .6, .5);
    if (first > 0) w.tap([.56, .44], first, held(t, GO - .05, GO + .06, .22)); if (second > 0) w.tap('highlight', second, held(t, MARK - .05, MARK + .06, .22));
    return () => {
      S.lines([['Tap.', .5, { size: 1.35, out: GO + .1 }]], t);
      S.lines([["It's recording.", GO + .15, { out: 3.05 }]], t);
      S.lines([['Tap to mark', 3.1, { out: 5.05 }], ['the good part.', 3.3, { col: YEL, out: 5.05 }]], t);
      S.lines([['Phone stays', 5.15], ['in your pocket.', 5.35, { col: YEL }]], t);
      if (t > MARK) S.confetti(S.cx, S.cy, t, MARK + .02, 34, [YEL, WHT], S.d * 1.4, 9);
    };
  },
};
