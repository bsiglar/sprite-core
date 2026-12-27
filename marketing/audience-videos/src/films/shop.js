// For people who run a business alone: hand off the paperwork, get a message when it's done.
import { COR, GRN, INK, SKY, WHT, YEL, back, ease, mix, out, part } from '../stage.js';
import { person, shopFront, slip, timer } from '../props.js';
const JOB = 'Go through this month’s receipts and tell me what’s missing.', TODO = [['Receipts', YEL], ['Orders', SKY], ['Emails', GRN], ['Rent', COR]], HIT = 11;
export default {
  id: 'shop', slug: 'for-shops', dur: 18, end: 15,
  look: { model: 'slim' },
  line: ['Help for', 'a team of one.'],
  sounds: [[0, 'whoosh'], ...TODO.map((_, i) => [1 + i * .5, 'pop']), [4, 'whoosh'], [5, 'keys', .8], [5.8, 'release'], [7.5, 'whoosh'], [8, 'bell'], [9.2, 'bell'], [HIT, 'buzz'], [HIT + .1, 'bell'], [HIT, 'whoosh']],
  draw(t, S, D) {
    const { W, H, g } = S, street = t < 4 || (t >= 7.5 && t < HIT), day = part(t, 7.5, 3.5);
    if (t < 4) S.fill('#A9DDF7'); else if (t < 7.5) S.flood('#A9DDF7', INK, part(t, 4, .5)); else if (t < HIT) S.flood(INK, day > .7 ? '#FFC98A' : '#A9DDF7', part(t, 7.5, .5)); else S.flood('#FFC98A', '#0F7C5C', part(t, HIT, .5));
    if (street) {
      const x = S.wide ? 1420 : W / 2, k = S.wide ? .92 : S.tall ? 1.14 : .74, y = S.wide ? 590 : S.tall ? 1110 : 700, inn = t < 4 ? back(part(t, -.25, .6), .8) : back(part(t, 7.25, .6), .8), road = y + 355 * k + (1 - Math.min(1, inn)) * H * .5;
      S.box(0, road, W, H, 0, '#8E99A8'); S.box(0, road, W, 22, 0, '#C3CBD6');
      S.at(x, y + (1 - inn) * H, k, shopFront(t, t > 7.5));
      if (t < 4) TODO.forEach(([s, c], i) => { const q = part(t, 1 + i * .5, .35); if (!q) return; const [a, b] = [[-250, -20], [170, 60], [-150, 170], [230, 250]][i]; S.at(x + a * k, y + b * k - (1 - out(q)) * 700, k * 1.12, slip(s, c), [-.12, .09, .07, -.08][i] + (1 - q) * .5); });
      else {
        [[7.7, COR, '#C98B68', 1], [8.4, SKY, '#8A5A3C', -1], [9.1, '#8E6BD8', '#E8B796', 1], [9.7, GRN, '#A86F4B', -1]].forEach(([a, c, skin, way]) => { const q = part(t, a, 3); if (!q) return; const px = x + way * mix(-W * .75, W * .75, q); S.at(px, y + 250 * k - Math.abs(Math.sin(t * 9)) * 8, k * 1.15, person(c, skin, t + a)); });
        const at = S.wide ? [215, 230] : S.tall ? [180, 620] : [120, 330]; S.at(...at, back(part(t, 7.9, .4)) * (S.tall ? 1.05 : .8), timer(day, `${9 + Math.floor(day * 7.99) > 12 ? Math.floor(day * 7.99) - 3 : 9 + Math.floor(day * 7.99)}:00`));
      }
    } else {
      const ph = D.phone(), late = t >= HIT, k = back(part(t, late ? HIT - .2 : 3.8, .6), 1), near = ease(part(t, late ? HIT + .3 : 4.4, .8)), size = S.p * mix(1, S.tall && !late ? 1.12 : 1.4, near), buzz = late && t < HIT + .4 ? 1 : 0;
      ph.place(S.cx + buzz * Math.sin(t * 95) * 8, mix(H + S.p, S.cy + size * near * (late ? .23 : S.tall ? .06 : -.13), k), size, .03, (late ? -.34 : .3) + ease(part(t, late ? HIT : 4, 3)) * (late ? .44 : -.4), 0);
      ph.screen(A => late ? A.phone({ screen: 'inbox', t, days: [{ day: 'Today', mail: [{ agent: 'claude', text: 'All checked. Two receipts are missing: the 4th and the 19th.', time: '4:02 PM', shown: out(part(t, HIT + .15, .4)) }, { agent: 'chatgpt', text: 'Your new price list is ready to print.', time: '1:30 PM', read: true }].filter(m => (m.shown ?? 1) > .05) }] })
        : A.phone({ screen: 'home', t, agent: 'claude', draft: t > 5 && t < 5.8 ? JOB.slice(0, Math.ceil(part(t, 5, .75) * 32)) : '', typing: t > 6.4, chat: [{ me: true, text: JOB, shown: out(part(t, 5.8, .3)) }].filter(m => m.shown > 0) }));
    }
    return () => {
      const dark = { col: INK };
      S.lines([['You run', .2, { ...dark, out: 3.8 }], ['the whole shop.', .4, { ...dark, out: 3.8 }]], t);
      S.lines([['Hand off', 4.2, { out: 7.3 }], ['the paperwork.', 4.4, { col: YEL, out: 7.3 }]], t);
      S.lines([['Go look after', 7.7, { ...dark, out: HIT - .15 }], ['your customers.', 7.9, { ...dark, out: HIT - .15 }]], t);
      S.lines([['It messages you', HIT + .2], ["when it's done.", HIT + .45, { col: YEL }]], t);
    };
  },
};
