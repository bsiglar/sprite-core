// For people who think while they walk: say the idea before it's gone.
import { INK, SKY, WHT, YEL, back, during, ease, mix, part, rnd } from '../stage.js';
import { bulb, cloud, tree } from '../props.js';
const TALK = [{ hold: 4.6, from: 5, len: 4.19, ask: 'Idea: a box that waters my plants while I’m away. How do I start?', let: 9.3, at: 10.2, reply: 'Start small. One pump, one soil sensor, one plant. Test it for a week.' }];
export default {
  id: 'walk', slug: 'for-walkers', dur: 18, end: 15,
  look: { model: 'slim', metal: 'silver', band: '#2E8B57' },
  line: ['Say the idea', "before it's gone."],
  voices: [[0, 5], [1, 10.25]],
  sounds: [[0, 'whoosh'], [1.5, 'pop'], [1.55, 'bell'], [4.6, 'press'], [9.3, 'release'], [10.1, 'tone']],
  draw(t, S, D) {
    const { g, W, H } = S, go = t * 150, dusk = ease(part(t, 7.5, 4)), hz = H * (S.tall ? .74 : .83), hue = (a, b) => `rgb(${a.map((v, i) => Math.round(mix(v, b[i], dusk)))})`;
    const q = g.createLinearGradient(0, 0, 0, hz); q.addColorStop(0, hue([78, 176, 240], [70, 58, 132])); q.addColorStop(1, hue([196, 234, 255], [255, 168, 108])); g.fillStyle = q; g.fillRect(0, 0, W, H);
    const sx = W * (S.wide ? .9 : .86), sy = mix(H * (S.wide ? .16 : .34), hz + 40, dusk); S.glow(sx, sy, 420, '#FFE27A88'); S.disc(sx, sy, S.tall ? 100 : 84, hue([255, 226, 122], [255, 214, 140]));
    for (let i = 0; i < 4; i++) { const x = ((i * 610 - go * .12) % (W + 500) + W + 500) % (W + 500) - 250; S.at(x, S.tall ? H * (.35 + .1 * (i % 3)) : H * (.07 + .04 * (i % 3)), (S.tall ? .8 : .55) + .3 * (i % 2), cloud, 0, .8 - .5 * dusk); }
    const hills = (f, y, a, c, e) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 12) g.lineTo(x, y + a * Math.sin((x + go * f) / e) + a * .5 * Math.sin((x + go * f) / e * 2.3 + 1)); g.lineTo(W, H); g.fill(); };
    hills(.25, hz - 80, 60, hue([134, 205, 150], [120, 96, 140]), 330); hills(.5, hz, 34, hue([88, 180, 110], [84, 78, 122]), 240);
    for (let i = 0; i < 7; i++) { const span = W + 500, x = ((i * 390 + rnd(i) * 160 - go) % span + span) % span - 250; S.at(x, hz + 10 + (i % 2) * 24, 1.1 + rnd(i + 9) * .5, tree(hue([40, 140 + i * 6, 84], [58, 62, 104]))); }
    S.box(0, hz + 130, W, H, 0, hue([240, 214, 160], [150, 112, 120])); for (let i = 0; i < 14; i++) { const x = ((i * 210 - go * 1.6) % (W + 300) + W + 300) % (W + 300) - 150; S.box(x, hz + 190 + (i % 3) * 60, 70, 9, 5, '#00000018'); }
    const hold = t > 4.6 && t < 9.3, says = t > 10.2 && t < 14.6, step = Math.abs(Math.sin(t * Math.PI * 1)) * 16 * (hold ? .5 : 1);
    if (hold || says) for (let i = 0; i < 4; i++) { const u = (t * (hold ? 1.1 : .8) + i / 4) % 1; S.ring(S.cx, S.cy, S.d * (.5 + u * .55), (1 - u) * .6, hold ? WHT : YEL, 11); }
    const w = D.watch();
    w.place(S.cx, mix(H + S.d, S.cy, back(part(t, -.25, .6), 1)) - step, S.d * (hold ? .97 : 1), .08, -.28 + ease(part(t, .5, 4)) * .34 + Math.sin(t * Math.PI) * .05, Math.sin(t * Math.PI) * .03);
    w.screen(A => A.talk(t, 'chatgpt', TALK)); w.tap([.6, .8], during(t, 3.8, 9.35), hold);
    return () => {
      const b = back(part(t, 1.5, .4), 2) * (1 - part(t, 4.2, .3)), hi = S.wide ? { y: 400 } : {};
      S.at(S.cx + S.d * (S.wide ? -.62 : .36), S.cy - S.d * (S.wide ? .46 : .52) - step, b * (S.tall ? 1.1 : S.wide ? 1 : .75), bulb(t), .12);
      S.lines([['Good ideas show up', .2, { col: INK, out: 2.7 }], ['on a walk.', .5, { col: INK, out: 2.7 }]], t, hi);
      S.lines([['Say them', 2.9, { col: INK, out: 5.4 }], ["before they're gone.", 3.1, { col: INK, out: 5.4 }]], t, hi);
      S.lines([['Phone stays in', 5.7, { col: INK, out: 9.2 }], ['your pocket.', 5.9, { col: INK, out: 9.2 }]], t, hi);
      S.lines([['And you have', 10.2], ['a first step.', 10.4, { col: YEL }]], t, hi);
    };
  },
};
