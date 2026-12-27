// One small feature in a few seconds, for phones. A reel is a list of shots, taps and words; this draws them.
import { INK, WHT, back, clamp, ease, held, mix, out, part, spring } from './stage.js';
import { swipe } from '../../kit/kit.js';

/** Which page the dial or the swipes have reached. `at` = the seconds of each click. */
export const paged = (t, at, from = 0) => { const n = at.filter(c => t >= c).length; return from + (n ? n - 1 + ease(part(t, at[n - 1], .3)) : 0); };
/** Words that are heard: whole words appear between two moments. */
export const heard = (t, words, from, to) => { const n = Math.round(part(t, from, to - from) * words.length); return n >= words.length ? n : words.lastIndexOf(' ', n) + 1; };
export const swiped = (t, at, way) => at.reduce((a, c) => a + clamp(swipe(t - c + .22, way).moved), 0);

/**
 * slides: [[from, color]], the background. words: [[from, to, line, line]], a line is a string or [string, color].
 * shots: [{ from, on, screen(A, t, press), taps, clicks, swipes, sway, top }]
 *   on: a watch from devices.js (dial, talk, allow, record), 'cover', a closed flip phone, or 'phone', with `at`: 'top' or 'end', the half of the phone to look at.
 *   screen: draws the moment and gives back where the buttons are. press(name) is 0 to 1 while the finger is on it.
 *   taps: [{ at, spot, name, until, beside }], clicks and swipes: seconds, `way` as in the kit's swipe().
 *   buttons: [{ at, i }], the watch's side buttons from the top. hand(d, t): anything else the finger does.
 */
export function reel({ id, dur, note, slides, words, shots, sounds = [], sparks }) {
  const end = dur - 1.5;
  const heardSounds = [[0, 'whoosh'], ...sounds, ...shots.slice(1).map(s => [s.from, 'whoosh']),
    ...shots.flatMap(s => [...(s.taps ?? []).map(q => [q.at, 'press']), ...(s.clicks ?? []).map((c, i) => [c, 'click', i]), ...(s.buttons ?? []).map(q => [q.at, 'press']), ...(s.swipes ?? []).map((c, i) => [c + .1, 'click', i])])].sort((a, b) => a[0] - b[0]);
  return {
    id, dur, end, note, reel: true, sounds: heardSounds,
    draw(t, S, D) {
      const at = slides.filter(s => t >= s[0]).length - 1, color = slides[at][1];
      S.flood(slides[Math.max(0, at - 1)][1], color, at ? part(t, slides[at][0], .45) : 1);
      S.glow(S.cx, S.cy, S.d * 1.15, '#FFFFFF2E');
      for (const [i, s] of shots.entries()) {
        const next = shots[i + 1]; if (t < s.from - .05 || (next && t > next.from + .5)) continue;
        const inn = i ? out(part(t, s.from, .5)) : back(part(t, -.4, .6), 1.1), gone = next ? ease(part(t, next.from, .4)) : 0;
        const taps = s.taps ?? [], x = S.cx + (i ? (1 - inn) * S.W * 1.1 : 0) - gone * S.W * 1.2, rise = i ? 0 : (1 - inn) * S.H * .6;
        const press = name => Math.max(0, ...taps.filter(q => (q.name ?? q.spot) === name).map(q => held(t, q.at, q.until ?? q.at + .12, .1, .2)));
        const down = Math.max(0, ...taps.map(q => held(t, q.at, q.until ?? q.at + .1, .08, .05))), last = taps.filter(q => t > (q.until ?? q.at + .1)).pop();
        const give = 1 - .03 * down + (last ? .03 * (spring(part(t, (last.until ?? last.at + .1), .5)) - 1) * (1 - down) : 0);
        let d;
        if (s.on === 'phone') {
          d = D.phone(); const wide = S.name !== 'tall', p = (s.size ?? 1960) * (wide ? .8 : 1), y = s.at === 'end' ? (wide ? 1030 : 1800) - p / 2 : (wide ? 70 : 590) + p / 2;
          d.place(x, y + rise, p * give, .03 + Math.sin(t * 1.5) * .015, (s.sway ?? -.12) + Math.sin(t * 1.1) * .05 + (1 - inn) * .5, 0);
        } else {
          const cover = s.on === 'cover'; d = cover ? D.cover() : D.watch(s.on); S.shadow(x, S.cy + S.d * .66 + rise, S.d * .5 * inn, .34);
          d.place(x, S.cy + rise, S.d * (cover ? 1.12 : 1) * give, .08 + Math.sin(t * 1.7) * .03, (s.sway ?? .1) - ease(part(t, s.from, 4)) * .2 + Math.sin(t * 1.3) * .05 + (i ? (1 - inn) * .8 : 0), 0);
          if (s.clicks) d.dial(paged(t, s.clicks) * Math.PI / 12);
        }
        d.screen(A => s.screen(A, t, press));
        for (const q of taps) { const until = q.until ?? q.at + .12, near = held(t, q.at - .15, until + .05, .55, .5); if (near > 0) d.tap(q.spot, near, held(t, q.at, until, .2), q.beside); }
        if (s.clicks) { const c = s.clicks, near = held(t, c[0] - .25, c.at(-1) + .4, .55, .5); if (near > 0) d.twist(paged(t, c) * Math.PI / 12, near, held(t, c[0] - .05, c.at(-1) + .35, .22)); }
        if (s.swipes) {
          const n = Math.max(0, s.swipes.filter(c => t >= c - .4).length - 1), q = swipe(t - s.swipes[n] + .22, s.way), before = n ? swipe(t - s.swipes[n - 1] + .22, s.way) : q, k = n ? ease(part(t, s.swipes[n] - .4, .3)) : 1;
          const near = held(t, s.swipes[0] - .2, s.swipes.at(-1) + .45, .55, .5);
          if (near > 0) d.touch(mix(before.u, q.u, k), mix(before.v, q.v, k), mix(before.lift, q.lift, k) + (1 - near) * 9);
        }
        for (const q of s.buttons ?? []) if (t > q.at - 1 && t < q.at + 1) d.button(q.i, held(t, q.at - .1, q.at + .2, .5, .45), held(t, q.at, q.at + .12, .12));
        s.hand?.(d, t);
      }
      return () => {
        // Where the phone runs up behind the words, the slide's colour covers it.
        const s = shots.filter(q => t >= q.from).pop();
        if (S.name === 'tall' && s.on === 'phone' && s.at === 'end') { const k = part(t, s.from - .01, .3), q = S.g.createLinearGradient(0, 0, 0, 720); q.addColorStop(0, color); q.addColorStop(.78, color); q.addColorStop(1, color + '00'); S.g.globalAlpha = k; S.g.fillStyle = q; S.g.fillRect(0, 0, S.W, 720); S.g.globalAlpha = 1; }
        for (const [from, to, ...rows] of words) S.lines(rows.map((r, i) => { const [text, col, size] = Array.isArray(r) ? r : [r]; return [text, from + i * .22, { col: col ?? (i ? INK : WHT), size, out: to }]; }), t);
        if (sparks) S.confetti(S.cx, S.cy, t, sparks, 50, [WHT, '#FFCA25', INK], S.d * 1.6, 5);
      };
    },
  };
}
