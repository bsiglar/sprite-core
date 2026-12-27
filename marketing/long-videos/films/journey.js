// What happens between a question on the wrist and the answer: who carries it, who can read it.
import { agentOf, appear, badge, clamp, easeInOut, easeOut, hold, lerp, logoFace, part, round, screens, sealed, spoken, talkSounds, talking, text, track } from '../film.js';

const Q = "What's left on my calendar today?", A = 'Two things left today: a dentist visit at 3, and dinner with Sam at 7.';
const SKY = ['#DCE7FF', '#A9C2F5'], INK = '#10203F';
const X = { watch: -15.5, phone: -6.5, relay: 3, laptop: 14 };

/** All four in a row. near = [[second, x, distance], …] is where the camera is; a fourth number is the height that has to stay in sight. */
function row(s, t, near, { phone, laptop, watch } = {}) {
  s.watch.scale.setScalar(1.55);
  s.place(s.watch, { x: X.watch, y: -0.6, ry: 0.22, rx: -0.05 }, t);
  s.showWatch({ t, ...(watch ?? { pages: [{ agent: 'claude' }] }) });
  s.phone.scale.setScalar(0.72);
  s.place(s.phone, { x: X.phone, y: -0.5, ry: 0.12, rx: -0.03 }, t + 1);
  s.showPhone({ t, ...(phone ?? { screen: 'home', agent: 'claude', chat: [] }) });
  s.laptop.scale.setScalar(0.42);
  s.place(s.laptop, { x: X.laptop, y: -4.2, z: 0, rx: 0.1, ry: -0.2 }, t + 2);
  s.laptop.setScreen((x, w, h) => { x.fillStyle = '#10151D'; x.fillRect(0, 0, w, h); laptop?.(x, w, h); });
  const [x, distance, top] = track(near.map(([at, a, b, c = 5.2]) => [at, [a, b, c]]), t);
  s.look({ x, y: top - 0.074 * distance, distance, shift: 0 }); // the devices begin a third of the way down, under the words
}
/** The relay is no device: a cloud, drawn flat. busy 0..1 makes it nod. */
function relay(s, t, name = 'Relay', k = 1) {
  if (k <= 0) return;
  const [cx, cy] = s.project(X.relay, -0.6, 0), [rx] = s.project(X.relay + 2.5, -0.6, 0), r = (rx - cx) * k, { x } = s;
  x.fillStyle = 'rgba(16,32,63,.10)'; x.beginPath(); x.ellipse(cx, cy + r * 1.05, r * 0.95, r * 0.12, 0, 0, 7); x.fill();
  const y = cy + Math.sin(t * 1.4) * r * 0.03;
  x.fillStyle = '#fff'; x.beginPath();
  x.arc(cx - r * 0.55, y + r * 0.2, r * 0.42, 0, 7); x.arc(cx - r * 0.1, y - r * 0.15, r * 0.58, 0, 7); x.arc(cx + r * 0.5, y + r * 0.12, r * 0.48, 0, 7);
  x.roundRect(cx - r * 0.75, y + r * 0.15, r * 1.5, r * 0.47, r * 0.2); x.fill();
  text(x, name, cx - 300, y + r * 0.02, 600, { size: r * 0.34, line: r * 0.4, weight: 700, color: INK, align: 'center', font: '"Inter Variable"' });
}
const labels = (s, list) => { for (const [id, words, k, y] of list) if (k > 0) { const [cx, cy] = s.project(X[id], y ?? -6.6, 0); s.x.globalAlpha = k; text(s.x, words, cx - 300, cy, 600, { size: 34, line: 40, weight: 600, color: INK, align: 'center', font: '"Inter Variable"' }); s.x.globalAlpha = 1; } };
/** A message on its way from a to b, over a little arc. open = readable, else locked. */
function message(s, a, b, k, { open, agent } = {}) {
  if (k <= 0 || k >= 1) return;
  const e = easeInOut(k), [ax, ay] = s.project(X[a], 2.4, 1), [bx, by] = s.project(X[b], 2.4, 1), { x } = s;
  const px = lerp(ax, bx, e), py = lerp(ay, by, e) - Math.sin(e * Math.PI) * 90;
  x.globalAlpha = Math.min(1, k * 8, (1 - k) * 8);
  if (open) {
    round(x, px - 120, py - 40, 240, 80, 40, '#fff');
    x.fillStyle = agent ? agentOf(agent).accent : '#3B6BE0';
    for (let i = 0; i < 9; i++) { const h = 14 + 34 * Math.abs(Math.sin(i * 1.7 + k * 14)); x.beginPath(); x.roundRect(px - 84 + i * 20, py - h / 2, 9, h, 4.5); x.fill(); }
  } else sealed(x, px, py, 56);
  x.globalAlpha = 1;
}
const run = (t, at, len = 1.5) => part(t, at, len);
const working = (t, say, logos, done) => (x, w, h) => {
  badge(x, agentOf('claude'), w / 2, 330, 430, done ? 'idle' : 'thinking', t, logos);
  text(x, 'Claude', 0, 560, w, { size: 90, line: 100, weight: 600, color: '#fff', align: 'center' });
  text(x, say, 100, 690, w - 200, { size: 60, line: 78, color: '#9DA7B6', align: 'center' });
};

export default {
  title: 'How OpenComs works, and who can read your messages',
  cover: { scene: 'sealed', at: [2, 0.2], top: true, big: 'Who can read your messages?', small: 'How OpenComs works' },
  scenes: [
    {
      id: 'question', colors: SKY, ink: INK, lead: 0.9,
      say: [
        { voice: 'you', say: Q, show: ['You ask your watch.'] },
        { voice: 'agent', say: A, gap: 1, show: ['An agent on your computer answers.'] },
        { say: "Here's what happens in between.", gap: 0.7, show: ['What happened in between?'] },
      ],
      play(L, end) {
        const ask = spoken(L[0], L[1], { agent: 'claude', said: Q, reply: A }), moves = [hold(ask)];
        return {
          sounds: talkSounds(ask),
          frame(s, t) {
            s.place(s.watch, { rx: -0.06, ry: track([[0, -0.4], [2, -0.2], [end, 0.1]], t) }, t);
            s.showWatch({ t, pages: [talking(t, ask), { agent: 'chatgpt' }, { agent: 'grok' }] });
            s.touch(moves, t, s.watch);
            s.look({ distance: track([[0, 19], [2, 17], [L[1].end, 14.5], [end, 17]], t) });
          },
        };
      },
    },
    {
      id: 'watch', chapter: '1  Watch to phone', colors: SKY, ink: INK, top: true,
      say: [
        { say: 'First, the watch hands your question to your phone. They are already paired, so that is a short trip.', show: ['The watch hands it to your phone', 'A short trip, between two devices you own'] },
      ],
      play(L, end) {
        const go = L[0].at + 1.2, there = go + 1.6;
        return {
          sounds: [[go, 'whoosh'], [there, 'message']],
          frame(s, t) {
            row(s, t, [[0, -0.5, 56], [2, -10.6, 40], [end, -10.2, 39]], { watch: { pages: [{ agent: 'claude', stage: 'you', said: Q }] }, phone: { screen: 'home', agent: 'claude', typing: t > there + 0.5, chat: t > there ? [{ me: true, text: Q, watch: true, shown: appear(t, there) }] : [] } });
          },
          over(s, t) { relay(s, t); message(s, 'watch', 'phone', run(t, go), { open: true }); },
        };
      },
    },
    {
      id: 'sealed', chapter: '2  Through the relay', colors: SKY, ink: INK, top: true, cut: true,
      say: [
        { say: 'Your phone seals it, so that only your computer can open it.', show: ['Your phone seals it', 'Only your computer can open it'] },
        { say: 'Then it travels through a relay, a small mailbox on the internet.', show: ['It goes through a relay', 'A small mailbox on the internet'], gap: 0.5 },
        { say: 'The relay passes sealed messages on. It cannot read them.', show: ['The relay can’t read it'], gap: 0.4 },
        { say: 'It does see that your phone and your computer are linked, when they are in touch, and what your phone is called.', show: ['What it does see', 'That the two are linked, when they talk, and your phone’s name'], gap: 0.4 },
      ],
      play(L, end) {
        const seal = L[0].at + 0.8, go = L[1].at + 0.3, on = L[2].at + 0.5;
        return {
          sounds: [[seal, 'tap'], [go, 'whoosh'], [go + 1.7, 'tick'], [on, 'whoosh']],
          frame(s, t) {
            row(s, t, [[0, -10.2, 39], [L[0].end, -4, 40], [L[1].end, 3, 42], [end, 5, 44]], { watch: { pages: [{ agent: 'claude', stage: 'you', said: Q }] }, phone: { screen: 'home', agent: 'claude', typing: true, chat: [{ me: true, text: Q, watch: true }] } });
          },
          over(s, t) {
            relay(s, t);
            const k = easeOut(part(t, seal, 0.4));
            if (k > 0 && t < go + 0.15) { const [cx, cy] = s.project(X.phone, 2.4, 1); s.x.globalAlpha = k; sealed(s.x, cx, cy, 56 * lerp(2, 1, k)); s.x.globalAlpha = 1; }
            message(s, 'phone', 'relay', run(t, go));
            if (t > go + 1.45 && t < on + 0.1) { const [cx, cy] = s.project(X.relay, 2.4, 1); sealed(s.x, cx, cy, 56); }
            message(s, 'relay', 'laptop', run(t, on, 1.9));
          },
        };
      },
    },
    {
      id: 'computer', chapter: '3  Your computer', colors: SKY, ink: INK, top: true, cut: true,
      say: [
        { say: 'Your computer opens it, and hands it to the agent you picked.', show: ['Your computer opens it'] },
        { say: 'The agent runs right there. It is signed in as you, with the plan you already pay for.', show: ['The agent runs right there', 'Signed in as you, with your own plan'], gap: 0.4 },
      ],
      play(L, end) {
        return {
          sounds: [[L[0].at + 0.6, 'done']],
          frame(s, t) {
            row(s, t, [[0, 5, 44], [1.6, 13.6, 31, 4.6], [end, 14, 29, 4.6]], { laptop: t < L[0].at + 0.6 ? null : working(t, t < L[1].at + 0.5 ? `“${Q}”` : 'Looking at your calendar…', s.logos) });
          },
          over(s, t) { relay(s, t); if (t < L[0].at + 0.6) { const [cx, cy] = s.project(X.laptop, 1, 1); sealed(s.x, cx, cy, 80 * (1 - 0.9 * part(t, L[0].at + 0.3, 0.3))); } },
        };
      },
    },
    {
      id: 'back', chapter: '4  And back', colors: SKY, ink: INK, top: true, cut: true,
      say: [
        { say: 'The answer goes back the same way, sealed again.', show: ['The answer comes back', 'Sealed again'] },
        { say: 'Your phone opens it. Your watch shows it, and reads it to you.', show: ['Your watch reads it to you'], gap: 0.9 },
      ],
      play(L, end) {
        const a = L[0].at + 0.2, b = a + 1.3, c = b + 1.3, d = Math.max(c + 0.3, L[1].at + 1.2), there = d + 1.1;
        return {
          sounds: [[a, 'whoosh'], [b, 'whoosh'], [c, 'message'], [d, 'whoosh'], [there, 'answer']],
          frame(s, t) {
            row(s, t, [[0, 14, 29, 4.6], [1.4, 0.7, 58], [c, 0.2, 57], [there + 0.3, -10.6, 40], [end, -11, 38]], {
              laptop: working(t, 'Done', s.logos, true),
              phone: { screen: 'home', agent: 'claude', typing: t < c, chat: [{ me: true, text: Q, watch: true }, ...(t > c ? [{ text: A, shown: appear(t, c) }] : [])] },
              watch: { pages: [t < there ? { agent: 'claude', stage: 'you', said: Q } : { agent: 'claude', stage: 'reply', from: 'you', k: part(t, there, 0.35), said: Q, reply: A }] },
            });
          },
          over(s, t) { relay(s, t); message(s, 'laptop', 'relay', run(t, a, 1.4)); message(s, 'relay', 'phone', run(t, b, 1.4)); message(s, 'phone', 'watch', run(t, d, 1.2), { open: true, agent: 'claude' }); },
        };
      },
    },
    {
      id: 'why', chapter: 'Why a relay?', colors: ['#FFE6A6', '#F7C64B'], top: true,
      say: [
        { say: 'Why not connect directly? Because phone and computer are rarely on the same network.', show: ['Why not connect directly?'] },
        { say: 'Both of them call the relay, so it works from anywhere, and you change nothing on your router.', show: ['It works from anywhere', 'Nothing to change on your router'], gap: 0.4 },
      ],
      play(L, end) {
        return {
          sounds: [[L[1].at + 0.2, 'tick'], [L[1].at + 0.9, 'tick']],
          frame(s, t) { row(s, t, [[0, 0.7, 60], [end, 0.7, 57]], { laptop: working(t, 'Ready', s.logos, true), phone: { screen: 'home', agent: 'claude', chat: [{ me: true, text: Q, watch: true }, { text: A }] } }); },
          over(s, t) {
            const { x } = s, [cx, cy] = s.project(X.relay, 0.2, 0);
            [['phone', L[1].at], ['laptop', L[1].at + 0.6]].forEach(([id, at]) => {
              const k = easeOut(part(t, at, 0.8)), [px] = s.project(X[id] + (id === 'phone' ? 2.6 : -5.4), 0.2, 0), end = lerp(px, cx, k * 0.98);
              if (k <= 0) return;
              x.save(); x.strokeStyle = '#14120B'; x.lineWidth = 7; x.lineCap = 'round'; x.setLineDash([2, 20]); x.lineDashOffset = (id === 'phone' ? -1 : -1) * t * 40;
              x.beginPath(); x.moveTo(px, cy); x.lineTo(end, cy); x.stroke(); x.restore();
            });
            relay(s, t);
          },
        };
      },
    },
    {
      id: 'keys', chapter: 'Passwords and keys', colors: ['#D9C8FF', '#A98BF5'],
      say: [
        { say: "And your passwords? You sign in on each company's own page, so OpenComs never sees them.", show: ['You sign in with each company', 'OpenComs never sees your password'] },
        { say: "If you use a key instead, it stays on your computer, or in your phone's secure storage.", show: ['Keys stay with you', 'On your computer, or in your phone’s secure storage'], gap: 0.5 },
      ],
      play(L, end) {
        return {
          sounds: [[L[1].at - 0.1, 'tap']],
          frame(s, t) {
            s.place(s.phone, { rx: -0.05, ry: track([[0, -0.7], [1.8, -0.2], [end, 0.06]], t) }, t);
            s.showPhone(screens([[0, { screen: 'connected' }], [L[1].at, { screen: 'connect' }]], t));
            s.look({ distance: track([[0, 42], [1.8, 32], [end, 27]], t) });
          },
        };
      },
    },
    {
      id: 'except', chapter: 'One exception', colors: ['#FFC9A8', '#FF9A62'],
      say: [
        { say: 'There is one exception. Some agents live in the cloud, and connect with a special link, called a connector.', show: ['One exception', 'Agents that connect with a link (MCP)'] },
        { say: 'Those cannot open sealed messages. So for them, the relay has to handle plain text.', show: ['Those aren’t sealed', 'The relay handles them as plain text'], gap: 0.4 },
      ],
      play(L, end) {
        return {
          sounds: [[L[1].at + 0.2, 'tick']],
          frame(s, t) { s.look({ distance: 40 }); },
          over(s, t) {
            // no device here: an envelope that opens
            const { x, width: w, height: h } = s, cx = w * 0.71, cy = h * 0.5 + Math.sin(t * 1.3) * 8, k = easeInOut(part(t, L[1].at, 0.7)), up = easeOut(part(t, 0.5, 0.6));
            x.save(); x.translate(cx, cy); x.scale(up, up);
            x.shadowColor = 'rgba(80,30,0,.3)'; x.shadowBlur = 60; x.shadowOffsetY = 30;
            round(x, -290, -150, 580, 380, 40, '#10151D'); x.shadowColor = 'transparent';
            const y = -120 - 170 * k;
            round(x, -240, y, 480, 260, 28, '#fff');
            x.globalAlpha = k; text(x, 'Your message, readable', -210, y + 40, 420, { size: 46, line: 58, weight: 600, color: '#14120B', align: 'center', font: '"Inter Variable"' }); x.globalAlpha = 1;
            round(x, -290, 0, 580, 230, [0, 0, 40, 40], '#1C232E');
            if (k < 1) round(x, -290, -150, 580, 200 * (1 - k), [40, 40, 0, 0], '#10151D');
            x.globalAlpha = 1 - k; sealed(x, 0, 20, 90); x.globalAlpha = 1;
            x.restore();
          },
        };
      },
    },
    {
      id: 'own', chapter: 'Or run your own', colors: ['#A5E6A0', '#56C271'],
      say: [
        { say: "Don't want to use our relay? Run your own. On Cloudflare, on a server, or on your own computer.", show: ['Run your own relay', 'Cloudflare, a server, or your own computer'] },
        { say: "It's all open source. So you don't have to take our word for any of this. You can read the code.", show: ['Don’t trust us.\nRead the code.'], gap: 0.5 },
      ],
      play(L, end) {
        const code = ['packages/', '  bridge     your computer', '  relay      the mailbox', '  protocol   the messages', 'apps/', '  android    phone and watch', '', 'LICENSE      MIT'];
        return {
          sounds: code.map((c, i) => [L[0].at + 0.2 + i * 0.22, 'key']),
          frame(s, t) {
            s.place(s.laptop, { x: 1, y: -8.6, z: -6, rx: 0.12, ry: track([[0, -0.5], [end, -0.15]], t) }, t);
            s.laptop.setScreen((x, w, h) => {
              x.fillStyle = '#1B2430'; x.fillRect(0, 0, w, h);
              round(x, 90, 70, w - 180, h - 140, 26, '#0B0E13');
              x.font = '400 62px "Roboto Mono"'; x.textBaseline = 'alphabetic'; x.letterSpacing = '0px';
              code.forEach((c, i) => { x.globalAlpha = easeOut(part(t, L[0].at + 0.2 + i * 0.22, 0.3)); x.fillStyle = /relay/.test(c) ? '#68D391' : /^\S/.test(c) ? '#7DD3FC' : '#F3F5F8'; x.fillText(c, 150, 190 + i * 94); });
              x.globalAlpha = 1;
            });
            s.look({ distance: track([[0, 74], [2, 66], [end, 60]], t), up: 0.08, shift: 1.05 });
          },
        };
      },
    },
    { id: 'end', colors: ['#A5E6A0', '#56C271'], cut: true, ends: 0, lead: 0.9, tail: 5.2, say: [{ say: 'OpenComs. Your agents, on your wrist.' }], play: () => ({ sounds: [], frame(s) { s.look({}); } }) },
  ],
};
