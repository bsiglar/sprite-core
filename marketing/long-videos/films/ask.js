// Agents that ask before they act: reading a request, saying yes, saying no, and how often you want to be asked.
import { MAIL, appear, clamp, desk, lerp, onPhone, onWatch, part, pressed, request, screens, track } from '../film.js';

const mail = { from: 'Mail', title: 'Send an email', to: 'sam@example.com', text: 'Hi Sam, are we still on for Saturday at 9? I’ll bring the coffee if you bring the map.' };
const wipe = { from: 'Claude', title: 'Run a command', about: 'Delete old photos to free up space', text: 'rm -r "Pictures/Photos 2019"' };

export default {
  title: 'Let AI agents work, but keep the last word',
  cover: { scene: 'yes', at: [1, 0.3], big: 'Your agent wants to send this.', small: 'Allow, or deny?' },
  scenes: [
    {
      id: 'worry', colors: ['#D5DBE6', '#9AA7BC'], lead: 0.5,
      say: [
        { say: 'An AI agent that can send emails and run commands is useful.', show: ['Agents can do real things.'] },
        { say: 'And a little scary.', show: ['Useful. And a little scary.'], gap: 0.4 },
        { say: 'So with OpenComs, it can ask you first.', show: ['So let them ask first.'], gap: 0.7 },
      ],
      play(L, end) {
        const doing = [{ agent: 'openclaw', doing: 'Writing an email' }, { agent: 'claude', doing: 'Cleaning up files' }, { agent: 'codex', doing: 'Changing code' }];
        return {
          sounds: [[L[2].at, 'buzz']],
          frame(s, t) {
            const k = track([[L[2].at - 0.3, 0], [L[2].at + 0.7, 1]], t);
            s.place(s.laptop, { x: 1, y: -8.6, z: -6 - 8 * k, rx: 0.12, ry: track([[0, -0.55], [end, -0.25]], t) }, t);
            s.laptop.setScreen((x, w, h) => desk(x, w, h, t, doing, s.logos));
            if (k > 0) {
              s.watch.scale.setScalar(2);
              s.place(s.watch, { x: 1.5, y: lerp(-22, -2.5, k), z: 9, rx: -0.06, ry: 0.1 }, t);
              s.showWatch({ t, pages: [{ agent: MAIL }], ask: { ...mail, scroll: 0 } });
            }
            s.look({ distance: track([[0, 62], [end, 56]], t), up: 0.08 });
          },
        };
      },
    },
    {
      id: 'yes', chapter: 'Say yes', colors: ['#A5E6A0', '#56C271'],
      say: [
        { say: 'Here, an agent called Mail wants to send an email. Your watch taps your wrist.', show: ['Your watch taps your wrist.'] },
        { say: 'You see who it goes to. And you can read the whole thing, not a summary.', show: ['Read the whole thing', 'Turn the dial to scroll'], gap: 0.3 },
        { say: 'Looks right? Allow.', show: ['Looks right? Allow.'], gap: 0.4 },
        { say: 'Now it is sent. Not before.', show: ['Sent. Not before.'], gap: 0.9 },
      ],
      play(L, end) {
        const r = request({ ask: mail, agent: MAIL, come: 1.2, read: L[1].at + 0.8, read2: L[1].end + 0.1, tap: L[2].end - 0.1 });
        return {
          sounds: [...r.sounds, [L[3].at, 'done']],
          frame(s, t) {
            s.place(s.watch, { x: r.shake(t), rx: -0.06, ry: track([[0, -0.7], [1.8, -0.25], [L[2].at, 0.05], [end, 0.2]], t) }, t);
            s.watch.setDial(r.dial(t));
            s.showWatch(r.state(t, t > L[3].at - 0.1 ? { pages: [{ agent: MAIL, stage: 'reply', from: 'logo', k: part(t, L[3].at - 0.1, 0.35), reply: 'Sent to Sam.' }] } : {}));
            s.touch(r.moves, t, s.watch, r.dial(t));
            s.look({ distance: track([[0, 23], [2, 17], [L[1].at + 0.5, 14.6], [end, 14]], t) });
          },
        };
      },
    },
    {
      id: 'no', chapter: 'Say no', colors: ['#FFB3A0', '#F4705C'],
      say: [
        { say: 'This time, something is off. You asked for more space, and the agent wants to delete your photos.', show: ['Wait. My photos?'] },
        { say: 'Deny.', show: 'Deny.', gap: 0.6 },
        { say: "It doesn't happen. The agent is told you said no, and not to try another way.", show: ['It doesn’t happen', 'The agent knows you said no'], gap: 0.8 },
        { say: 'And if you never answer, that counts as a no, too.', show: ['No answer means no.'], gap: 0.4 },
      ],
      play(L, end) {
        const r = request({ ask: wipe, agent: 'claude', come: 0.9, read: L[0].at + 2.6, read2: L[0].end, tap: L[1].end - 0.1, name: 'deny', note: 'Denied', from: 0 });
        const reply = L[2].at + 2.2;
        return {
          sounds: [...r.sounds, [reply, 'answer']],
          frame(s, t) {
            s.place(s.watch, { x: r.shake(t), rx: -0.06, ry: track([[0, 0.7], [1.8, 0.2], [L[1].at, -0.05], [end, -0.2]], t) }, t);
            s.watch.setDial(r.dial(t));
            s.showWatch(r.state(t, t > reply ? { pages: [{ agent: 'claude', stage: 'reply', from: 'logo', k: part(t, reply, 0.35), reply: 'OK, I left your photos alone. Want a list of other big files?' }] } : {}));
            s.touch(r.moves, t, s.watch, r.dial(t));
            s.look({ distance: track([[0, 23], [2, 16], [L[1].at, 14.4], [end, 14]], t) });
          },
        };
      },
    },
    {
      id: 'phone', chapter: 'On your phone', colors: ['#A9D8FF', '#5AAEF5'],
      say: [
        { say: 'Not wearing the watch? The same request is in the chat on your phone.', show: ['Same request,\non your phone'] },
      ],
      play(L, end) {
        const home = { screen: 'home', agent: 'openclaw', chat: [{ me: true, text: 'Ask Sam about Saturday.' }], ask: mail }, tap = L[0].end - 0.5;
        const moves = [{ on: 'phone', t: tap, at: onPhone(home, 'allow'), name: 'allow' }];
        return {
          tail: 1.2, sounds: [[tap, 'tap']],
          frame(s, t) {
            s.place(s.phone, { rx: -0.04, ry: track([[0, -0.8], [1.8, -0.2], [end, 0.04]], t) }, t);
            s.showPhone({ t, ...home, press: pressed(moves, t) });
            s.touch(moves, t, s.phone);
            s.look({ distance: track([[0, 42], [1.8, 31], [end, 25]], t), y: track([[1.4, 0], [3, -2.4]], t) });
          },
        };
      },
    },
    {
      id: 'modes', chapter: 'Ask, Auto, Full auto', colors: ['#D9C8FF', '#A98BF5'],
      say: [
        { say: 'Too many questions? You choose how much each agent may do by itself. This is Claude.', show: ['Too many questions?', 'Choose for each agent'] },
        { say: 'Ask means you decide every time.', show: ['Ask', 'You decide each time'], gap: 0.5 },
        { say: "Auto lets Claude's own safety check handle the routine. You only decide what it stops.", show: ['Auto', 'You decide only what its safety check stops'], gap: 0.5 },
        { say: 'And full auto checks nothing. A bad email or web page could then make it delete or send your files. So think twice about that one.', show: ['Full auto', 'Nothing is checked. Think twice.'], gap: 0.5 },
      ],
      play(L, end) {
        const picks = [[0, 'auto'], [L[1].at, 'ask'], [L[2].at, 'auto'], [L[3].at + 0.2, 'full']], back = L[3].end - 0.3;
        picks.push([back, 'auto']);
        const moves = picks.slice(1).map(([t, m]) => ({ on: 'phone', t, at: onPhone({ screen: 'mode' }, m), name: m }));
        return {
          sounds: moves.map((m) => [m.t, 'tap']),
          frame(s, t) {
            s.place(s.phone, { rx: -0.05, ry: track([[0, -0.8], [1.8, -0.18], [end, 0.05]], t) }, t);
            s.showPhone({ t, screen: 'mode', mode: picks.findLast(([a]) => t >= a + (a ? 0.12 : 0))[1], press: pressed(moves, t) });
            s.touch(moves, t, s.phone);
            s.look({ distance: track([[0, 42], [1.8, 29], [end, 25]], t), y: track([[1.8, 0], [L[1].at, -0.6]], t) });
          },
        };
      },
    },
    {
      id: 'honest', chapter: 'What to know', colors: ['#FFE6A6', '#F7C64B'],
      say: [
        { say: 'Not every agent can ask. Claude, Codex and OpenClaw can.', show: ['These can ask', 'Claude, Codex, OpenClaw'] },
        { say: 'Grok cannot, yet. So on a new setup, its commands and file changes stay off, until you switch them on.', show: ['Grok can’t, yet', 'Its commands and file changes start switched off'], gap: 0.5 },
      ],
      play(L, end) {
        const list = [['claude', 1.7], ['codex', 2.3], ['openclaw', 2.9]].map(([a, d]) => [a, L[0].at + d]), grok = L[1].at - 0.2;
        const order = ['claude', 'codex', 'openclaw', 'grok'];
        return {
          sounds: [...list.map(([, a]) => [a, 'tick']), [grok, 'whoosh']],
          frame(s, t) {
            const at = track([[0, 0], [list[1][1] - 0.15, 0], [list[1][1] + 0.15, 1], [list[2][1] - 0.15, 1], [list[2][1] + 0.15, 2], [grok, 2], [grok + 0.4, 3]], t);
            s.place(s.watch, { rx: -0.06, ry: track([[0, 0.6], [1.8, 0.15], [end, -0.2]], t) }, t);
            s.watch.setDial(at * 0.46);
            s.showWatch({ t, pages: order.map((agent) => ({ agent })), page: at });
            s.look({ distance: track([[0, 23], [2, 16.5], [end, 15]], t) });
          },
        };
      },
    },
    { id: 'end', colors: ['#FFE6A6', '#F7C64B'], cut: true, ends: 0, lead: 0.9, tail: 5.2, say: [{ say: 'OpenComs. Let your agents work, and keep the last word.' }], play: () => ({ sounds: [], frame(s) { s.look({}); } }) },
  ],
};
