// For people who use several AIs: many places to look become one dial.
import { strokes } from '../../../kit/kit.js';
import { agentOf, logoFace } from '../../../app-screens/lib.js';
import { INK, WHT, YEL, SKY, back, during, ease, mix, out, part } from '../stage.js';
import { AGENTS, BACK, NAME, logoSetting } from '../screens.js';
const FOR = ['for writing.', 'for planning.', 'for the news.', 'for email.'], MORE = ['One app.', 'Another app.', 'And another.', 'And one more.'], IN = [.25, .75, 1.25, 1.75], TURN = 5.6;
export default {
  id: 'many', slug: 'for-many-ais', dur: 18, end: 15,
  look: { model: 'classic', metal: 'graphite', band: '#E4E7EC' },
  line: ['One place for the agents', 'you already use.'],
  sounds: [...IN.map((t, i) => [t, 'pop']), ...IN.map((t, i) => [2.5 + i * .3, 'click', i]), [4, 'whoosh'], [TURN + .5, 'click', 1], [TURN + 1.4, 'click', 3], [TURN + 2.3, 'click', 5], [9.5, 'whoosh'], [10.1, 'bell'], [10.7, 'bell'], [11.3, 'bell'], [13, 'chord']],
  draw(t, S, D) {
    const { g, W, H } = S, s = strokes(t - TURN, { count: 3, by: .8 }), page = s.dial / .8, i = Math.min(3, Math.round(page));
    if (t < 9.5) { const c = AGENTS.map(a => BACK[a]), at = [4, TURN + .5, TURN + 1.4, TURN + 2.3][i]; S.flood(c[Math.max(0, i - 1)], c[i], i ? part(t, at, .5) : 1); }
    else if (t < 13) S.flood(BACK.openclaw, INK, part(t, 9.5, .5)); else S.flood(INK, YEL, part(t, 13, .5));
    if (t >= 4) {
      const w = D.watch(), inn = back(part(t, 4.05, .6), 1.2), spin = ease(part(t, 9.45, .7));
      w.place(S.cx, S.cy, S.d * inn, .08 + Math.sin(t * 1.7) * .03, .25 - ease(part(t, 4.2, 4)) * .4 + spin * Math.PI * 2 + ease(part(t, 13, 1.5)) * .35, 0);
      w.dial(s.dial);
      const mail = [['claude', 1, 10.1], ['grok', 2, 10.7], ['openclaw', 1, 11.3]].map(([agent, count, at]) => ({ agent, count, shown: back(part(t, at, .35), 1.2) }));
      w.screen(A => spin < .5 ? A.faces(page) : A.messages(mail, t));
      w.twist(s, during(t, 5.1, 8.35));
    }
    return () => {
      // Four stripes, one for each AI. They close around the watch.
      if (t < 4.6) {
        const shut = ease(part(t, 4, .55)); g.save();
        if (shut) { g.beginPath(); g.rect(0, 0, W, H); g.moveTo(S.cx + S.R * 1.8 * shut, S.cy); g.arc(S.cx, S.cy, S.R * 1.8 * shut, 0, 7, true); g.clip('evenodd'); }
        S.box(0, 0, W, H, 0, t < 1.75 ? INK : BACK.openclaw);
        AGENTS.forEach((a, n) => {
          const k = out(part(t, IN[n], .35)); if (!k) return;
          const bw = S.wide ? W / 4 : W, bh = S.wide ? H : H / 4, x = S.wide ? n * bw : (1 - k) * (n % 2 ? W : -W), y = S.wide ? (1 - k) * (n % 2 ? H : -H) : n * bh, swap = part(t, 2.5 + n * .3, .3);
          S.box(x, y, bw + 1, bh + 1, 0, BACK[a]);
          const lx = S.wide ? x + bw / 2 : x + W * .2, ly = S.wide ? y + H * .36 : y + bh / 2, d = S.wide ? 250 : S.tall ? 250 : 170;
          S.at(lx, ly, back(part(t, IN[n] + .1, .4)), q => { q.beginPath(); q.arc(0, 0, d / 2, 0, 7); q.clip(); logoFace(q, agentOf(a), 0, 0, d + 8, logoSetting()); });
          const tx = S.wide ? lx : x + W * .37, ty = S.wide ? y + H * .62 : ly, z = S.wide ? 62 : S.tall ? 84 : 66, al = S.wide ? 'center' : 'left';
          const words = (a1, b1, k1) => { if (k1 <= 0) return; g.globalAlpha = k1; if (a1) S.say(a1, tx, ty - z * .58, z, { col: WHT, weight: 800, align: al }); S.say(b1, tx, ty + (a1 ? z * .58 : 0), a1 ? z * .86 : z * 1.1, { col: a1 ? '#FFFFFFD0' : YEL, weight: a1 ? 600 : 800, align: al }); g.globalAlpha = 1; };
          words(NAME[a], FOR[n], part(t, IN[n] + .15, .2) * (1 - part(swap, 0, .4))); words('', MORE[n], part(swap, .4, .6));
        });
        g.restore();
      }
      S.lines([['Or just', 4.45, { out: 9.3 }], ['one dial.', 4.65, { col: i === 2 ? YEL : INK, out: 9.3 }]], t);
      S.lines([['And one place', 9.9, { out: 12.8 }], ['for what they left.', 10.1, { col: SKY, out: 12.8 }]], t);
      S.lines([['On the plans', 13.1, { col: INK }], ['you already have.', 13.3, { col: INK }]], t);
    };
  },
};
