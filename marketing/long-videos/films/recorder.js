// One conversation about a garden, from the first tap to "who does what?".
import { appear, clamp, lerp, onPhone, onWatch, part, pressed, screens, track } from '../film.js';

const LINES = [
  { who: 'Sam', at: 12, time: '2:03 PM', text: 'Let’s put the tomatoes by the south wall. They get sun all day there.' },
  { who: 'You', at: 21, time: '2:03 PM', star: true, text: 'Good. I’ll pick up the wood for the beds on Friday.' },
  { who: 'Sam', at: 30, time: '2:03 PM', text: 'Then I’ll bring the soil on Saturday morning.' },
  { who: 'You', at: 38, time: '2:04 PM', text: 'And the old shed? Do we keep it?' },
  { who: 'Sam', at: 44, time: '2:04 PM', text: 'For this year. It holds all the tools.' },
];
const PAGE = { screen: 'recording', title: 'Garden plan with Sam', detail: 'Today · 24 min', people: ['You', 'Sam'], stars: 1, length: 1452 };
const pages = [{ agent: 'claude' }, { agent: 'chatgpt' }, { type: 'recorder' }], rec = { seconds: 1, marks: 0 };
const RED = ['#FFB3A0', '#F4705C'], TAG = 'Experimental';

export default {
  title: 'Record a conversation on your watch, then ask what you agreed',
  cover: { scene: 'read', at: [1, 1.5], big: 'Who said what?', small: 'The recorder in OpenComs, an experiment' },
  scenes: [
    {
      id: 'forget', colors: ['#D5DBE6', '#9AA7BC'], lead: 0.6,
      say: [
        { say: 'You have a good talk. You make a plan together.', show: ['A good talk.'] },
        { say: "And a day later, who was going to buy the wood?", show: ['Wait. Who was buying the wood?'], gap: 0.6 },
      ],
      play: (L, end) => ({
        sounds: LINES.map((l, i) => [0.4 + i * 0.35, 'tick']),
        frame(s) { s.look({ distance: 30 }); }, // no device: the words float by themselves
        over(s, t) {
          const { x, width: w, height: h } = s;
          LINES.forEach((l, i) => {
            const k = appear(t, 0.4 + i * 0.35), gone = appear(t, L[1].at - 0.2 + i * 0.3, 0.9), me = l.who === 'You';
            if (k * (1 - gone) <= 0) return;
            const y = h * 0.13 + i * 158 - gone * 90 + (1 - k) * 40 + Math.sin(t * 1.2 + i) * 5, at = l.text.length > 40 ? l.text.lastIndexOf(' ', 40) : 99;
            const a = l.text.slice(0, at), b = l.text.slice(at + 1);
            x.save(); x.globalAlpha = k * (1 - gone);
            x.font = '500 34px "Inter Variable"'; x.textBaseline = 'alphabetic'; x.letterSpacing = '-.5px';
            const wide = Math.max(x.measureText(a).width, x.measureText(b).width) + 72, left = me ? w * 0.94 - wide : w * 0.54;
            x.fillStyle = me ? '#2A3342' : '#fff'; x.beginPath(); x.roundRect(left, y, wide, b ? 126 : 84, 36); x.fill();
            x.fillStyle = me ? '#fff' : '#14120B'; x.fillText(a, left + 36, y + 53); if (b) x.fillText(b, left + 36, y + 97);
            x.restore();
          });
        },
      }),
    },
    {
      id: 'start', chapter: 'Start', tag: TAG, colors: RED,
      say: [
        { say: "OpenComs has a recorder. It's still an experiment, so expect rough edges.", show: ['A recorder on your wrist'] },
        { say: 'First, ask everyone if it is all right.', show: ['Ask first.', 'Everyone should know they’re recorded'], gap: 0.4 },
        { say: 'Then tap, and talk.', show: ['Tap, and talk.'], gap: 0.4 },
      ],
      play(L, end) {
        const tap = L[2].at + 0.45, moves = [{ t: tap, at: onWatch({ pages, page: 2 }, 'record'), name: 'record' }];
        return {
          sounds: [[tap, 'tap']],
          frame(s, t) {
            s.place(s.watch, { rx: -0.06, ry: track([[0, 0.7], [1.8, 0.2], [end, -0.05]], t) }, t);
            s.showWatch({ t, pages, page: 2, press: pressed(moves, t), recording: t > tap + 0.25 ? { ...rec, seconds: t - tap } : null });
            s.touch(moves, t, s.watch);
            s.look({ distance: track([[0, 23], [2, 17], [end, 15]], t) });
          },
        };
      },
    },
    {
      id: 'mark', chapter: 'Highlight', tag: TAG, colors: RED, cut: true,
      say: [
        { say: 'After a moment, the screen dims. It keeps recording, and you can forget about it.', show: ['It dims, and keeps going.'] },
        { say: 'When something matters, touch the watch to wake it. Then tap Highlight.', show: ['Highlight what matters.'], gap: 0.5 },
        { say: "When you're done, tap Stop. It asks once more, so a stray touch can't end it.", show: ['Stop. Really stop?', 'It asks once more'], gap: 0.9 },
      ],
      play(L, end) {
        const dim = L[0].at + 1, wake = L[1].at + 1.5, star = L[1].end - 0.1, stop = L[2].at + 1.1, sure = L[2].end + 0.1;
        const moves = [{ t: wake, at: [0.55, 0.42] }, { t: star, at: onWatch({ recording: rec }, 'highlight'), name: 'highlight' }, { t: stop, at: onWatch({ recording: rec }, 'stop'), name: 'stop' }, { t: sure, at: onWatch({ recording: { ...rec, stopping: true } }, 'stopNow'), name: 'stopNow' }];
        return {
          tail: 1.2, sounds: [[wake, 'tap'], [star, 'star'], [stop, 'tap'], [sure, 'tap']],
          frame(s, t) {
            // the clock jumps ahead while nobody looks
            const seconds = t < dim + 1.2 ? 2 + t : t < stop - 0.3 ? lerp(4, 743, clamp((t - dim - 1.2) / 1.6)) + t : 1444 + t - stop;
            s.place(s.watch, { rx: -0.06, ry: track([[0, -0.05], [L[1].at, 0.12], [end, -0.15]], t) }, t);
            s.showWatch({ t, pages, page: 2, press: pressed(moves, t), recording: t < sure + 0.25 ? { seconds, dim: t > dim && t < wake + 0.1, marks: t > star + 0.05 ? 1 : 0, stopping: t > stop + 0.25 } : null, ...(t > sure ? { pages: [...pages.slice(0, 2), { type: 'recorder', note: 'Sending to phone…' }] } : {}) });
            s.touch(moves, t, s.watch);
            s.look({ distance: track([[0, 15], [end, 14]], t) });
          },
        };
      },
    },
    {
      id: 'read', chapter: 'Read it', tag: TAG, colors: ['#A9D8FF', '#5AAEF5'],
      say: [
        { say: 'The recording goes to your phone. There, Eleven Labs turns it into text, with your own key.', show: ['Sound becomes text', 'By ElevenLabs, with your own key'] },
        { say: 'You see who said what, and when. And your highlight is right there.', show: ['Who said what, and when'], gap: 0.4 },
        { say: 'If a name or a word is wrong, tap it, or hold the line, and fix it.', show: ['Something wrong?\nFix it.', 'Tap a name. Hold a line.'], gap: 0.4 },
      ],
      play(L, end) {
        const here = L[0].end - 0.9;
        return {
          sounds: LINES.map((l, i) => [here + i * 0.3, 'tick']),
          frame(s, t) {
            s.place(s.phone, { rx: -0.05, ry: track([[0, -0.8], [1.8, -0.2], [end, 0.06]], t) }, t);
            s.showPhone(t < here - 0.3
              ? { t, screen: 'recorder', list: [{ title: 'Garden plan with Sam', detail: 'Writing it down…', shown: appear(t, 1.2) }, { title: 'Book club', detail: 'Tuesday · 51 min' }, { title: 'Call with the plumber', detail: 'Monday · 6 min' }] }
              : { t, ...PAGE, from: { t, screen: 'recorder', list: [{ title: 'Garden plan with Sam', detail: 'Today · 24 min' }, { title: 'Book club', detail: 'Tuesday · 51 min' }, { title: 'Call with the plumber', detail: 'Monday · 6 min' }] }, k: part(t, here - 0.3, 0.22), scroll: track([[L[1].at + 0.6, 0], [L[1].end, 150], [L[2].at, 150], [L[2].at + 1, 60]], t), lines: LINES.map((l, i) => ({ ...l, shown: appear(t, here + i * 0.3) })) });
            s.look({ distance: track([[0, 42], [1.8, 32], [here + 1, 27], [end, 25]], t) });
          },
        };
      },
    },
    {
      id: 'ask', chapter: 'Ask about it', tag: TAG, colors: ['#D9C8FF', '#A98BF5'],
      say: [
        { say: 'Or skip the reading. Pick an agent, and ask.', show: ['Or just ask.'] },
        { voice: 'you', say: 'Who does what?', gap: 0.8 },
        { voice: 'agent', say: 'You buy the wood on Friday. Sam brings the soil on Saturday morning.', gap: 0.9 },
        { say: 'The agent gets the text, not the sound.', show: ['It gets the text.\nNot the sound.'], gap: 0.6 },
      ],
      play(L, end) {
        const tap = L[0].end - 0.3, page = { ...PAGE, lines: LINES }, moves = [{ on: 'phone', t: tap, at: onPhone(page, 'ask'), name: 'ask' }], q = L[1].at - 0.1, a = L[2].at - 0.2;
        return {
          sounds: [[tap, 'tap'], [q, 'press'], [a, 'answer']],
          frame(s, t) {
            s.place(s.phone, { rx: -0.05, ry: track([[0, 0.7], [1.8, 0.2], [end, -0.05]], t) }, t);
            s.showPhone({ ...screens([[0, page], [tap + 0.25, { screen: 'home', agent: 'claude', typing: t > q + 0.6 && t < a, chat: [...(t > q ? [{ me: true, text: 'Who does what?', shown: appear(t, q) }] : []), ...(t > a ? [{ text: 'You buy the wood on Friday. Sam brings the soil on Saturday morning.', shown: appear(t, a) }] : [])] }]], t), press: pressed(moves, t) });
            s.touch(moves, t, s.phone);
            s.look({ distance: track([[0, 42], [1.8, 29], [end, 26]], t), y: track([[tap, 0.8], [tap + 1.4, -1.6]], t) });
          },
        };
      },
    },
    {
      id: 'keep', chapter: 'Where it stays', tag: TAG, colors: ['#A5E6A0', '#56C271'],
      say: [
        { say: 'Your recordings are kept on your phone, not on a server of ours.', show: ['Kept on your phone', 'Not on a server of ours'] },
        { say: 'So if you ever remove the app, save them to a file first.', show: ['Save them first', 'Removing the app deletes them'], gap: 0.5 },
      ],
      play: (L, end) => ({
        sounds: [[L[1].at, 'tick']],
        frame(s, t) {
          s.watch.scale.setScalar(1.35);
          s.place(s.watch, { x: -3, y: -3.4, z: 5, rx: -0.06, ry: track([[0, 0.8], [2, 0.2]], t) }, t);
          s.showWatch({ t, pages: [...pages.slice(0, 2), { type: 'recorder', note: 'On your phone' }], page: 2 });
          s.place(s.phone, { x: 4, rx: -0.04, ry: track([[0, -0.8], [2, -0.22]], t) }, t + 1);
          s.showPhone({ t, screen: 'recorder', list: [{ title: 'Garden plan with Sam', detail: 'Today · 24 min' }, { title: 'Book club', detail: 'Tuesday · 51 min' }, { title: 'Call with the plumber', detail: 'Monday · 6 min' }] });
          s.look({ distance: track([[0, 54], [2.2, 46], [end, 42]], t) });
        },
      }),
    },
    { id: 'end', colors: ['#A5E6A0', '#56C271'], cut: true, ends: 0, lead: 0.9, tail: 5.2, say: [{ say: 'OpenComs. Keep what was said.' }], play: () => ({ sounds: [], frame(s) { s.look({}); } }) },
  ],
};
