// For people with many meetings: listen, and let the watch keep the words. The recorder is experimental, and the card says so.
import { COR, INK, SKY, WHT, YEL, back, during, ease, mix, out, part } from '../stage.js';
const TAP = 7, STAR = 9.5, PHONE = 11.5;
const NOTES = ['so the launch moves to', 'wait, what was the date?', 'Sam: something about boxes', 'who said they would call??'];
const LINES = [{ who: 'Sam', time: '10:03 AM', text: 'The boxes arrive on the 12th, so let’s open on the 14th.' }, { who: 'You', time: '10:03 AM', star: true, text: 'Good. I’ll call the printer today.' }, { who: 'Sam', time: '10:04 AM', text: 'Then I’ll send out the invitations.' }];
export default {
  id: 'meet', slug: 'for-meetings', dur: 18, end: 15,
  look: { model: 'slim', metal: 'black', band: '#3A4250' },
  line: ['Listen now.', 'Read it later.'],
  note: 'Early test version. The recorder is experimental.',
  sounds: [[0, 'whoosh'], [.3, 'keys', 1], [1.3, 'keys', 1], [2.3, 'keys', .9], [3.4, 'whoosh'], [TAP, 'press'], [TAP + .15, 'tone'], [STAR, 'press'], [STAR + .05, 'bell'], [PHONE, 'whoosh'], [PHONE + .6, 'chord']],
  draw(t, S, D) {
    const { H } = S; if (t < PHONE) S.flood(SKY, COR, part(t, 3.5, .5)); else S.flood(COR, INK, part(t, PHONE, .5));
    if (t < 3.75) {
      const l = D.laptop(), x = S.wide ? 1410 : 540, y = S.wide ? 570 : S.tall ? 1120 : 710, s = S.wide ? 880 : S.tall ? 1000 : 820;
      l.place(x + Math.sin(t * 47) * 3, mix(H + s, y, back(part(t, -.25, .6), 1)) + ease(part(t, 3.4, .35)) * H, s, .2, -.2 + ease(part(t, 0, 3.4)) * .2, Math.sin(t * 39) * .004);
      l.screen(A => A.terminal(NOTES.map((n, i) => [n, i % 2 ? '#F6AD55' : WHT, part(t, .3 + i * .75, .7)]), t, 74));
    } else if (t < PHONE) {
      const w = D.watch(), rec = t > TAP + .1, ring = part(t, TAP + .1, .6), star = part(t, STAR + .05, .7);
      if (rec) S.ring(S.cx, S.cy, S.d * (.45 + ring * .7), (1 - ring) * .8, WHT, 14); if (star > 0) S.ring(S.cx, S.cy, S.d * (.45 + star * .7), (1 - star) * .9, YEL, 14);
      w.place(S.cx, mix(-S.d, S.cy, back(part(t, 3.65, .6), 1.1)), S.d, .08 + Math.sin(t * 1.7) * .03, .3 - ease(part(t, 4, 4)) * .45 + Math.sin(t * 1.2) * .04, 0);
      const push = at => part(t, at - .08, .08) * (1 - part(t, at + .2, .25));
      // The clock jumps ahead, so a whole meeting fits.
      w.screen(A => A.recorder(rec ? { seconds: t < 8.6 ? t - TAP - .1 : 1090 + t, marks: t > STAR + .05 ? 1 : 0, pop: t > STAR + .05 ? 1 - part(t, STAR + .3, .6) : 0 } : null, { record: push(TAP), highlight: push(STAR) }));
      w.tap(rec ? 'highlight' : 'record', during(t, 6.2, TAP + .12, .5) + during(t, 8.7, STAR + .1, .5), Math.abs(t - TAP) < .1 || Math.abs(t - STAR) < .1);
    } else {
      const ph = D.phone(), near = ease(part(t, PHONE + .2, .8)), size = S.p * mix(1, 1.3, near);
      ph.place(S.cx, mix(H + S.p, S.cy + size * near * .16, back(part(t, PHONE - .25, .6), 1)), size, .03, -.32 + ease(part(t, PHONE, 3)) * .4, 0);
      ph.screen(A => A.phone({ screen: 'recording', t, title: 'Shop opening', detail: 'Today · 24 min', people: ['You', 'Sam'], stars: 1, length: 1452, lines: LINES.map((l, i) => ({ ...l, at: 12 + i * 9, shown: out(part(t, PHONE + .5 + i * .35, .4)) })) }));
    }
    return () => {
      const dark = { col: INK };
      S.lines([['Taking notes?', .2, { ...dark, out: 3.3 }], ['Or listening?', 1.6, { col: WHT, out: 3.3 }]], t);
      S.lines([['Ask everyone.', 4, { ...dark, out: 7.6 }], ['Then tap.', 5.4, { out: 7.6 }]], t);
      S.lines([['Tap again for', 7.9, { ...dark, out: PHONE - .2 }], ['the good part.', 8.1, { out: PHONE - .2 }]], t);
      S.lines([['Read it later.', PHONE + .2], ['Who said what.', PHONE + .8, { col: YEL }]], t);
    };
  },
};
