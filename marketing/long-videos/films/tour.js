// The whole app, one chapter for each thing it does.
import { MAIL, appear, clamp, desk, dialed, easeOut, hold, lerp, onPhone, onWatch, part, pressed, request, screens, sealed, seen, spoken, strokes, talkSounds, talking, terminal, ticks, track } from '../film.js';
import { swipe } from '../../kit/kit.js';

const Q = "What's left on my calendar today?", A = 'Two things left today: a dentist visit at 3, and dinner with Sam at 7.';
const FOUR = [{ agent: 'claude' }, { agent: 'chatgpt' }, { agent: 'grok' }, { agent: 'openclaw' }];
const LONG = 'Saturday looks best. Dry until 6, and the trail is open. I made a plan with three stops.';
const WHOLE = 'Saturday looks best. Dry until 6, and the trail is open. I made a plan with three stops:\n\n1. Park at the north gate by 9.\n2. Lake loop, about two hours. Lunch at the far side.\n3. Back over the ridge before 3.\n\nPack rain jackets anyway: the forecast changes on Friday evening.';
const mail = { from: 'Mail', title: 'Send an email', to: 'sam@example.com', text: 'Hi Sam, are we still on for Saturday at 9? I’ll bring the coffee if you bring the map.' };
const saved = {
  screen: 'recording', title: 'Garden plan with Sam', detail: 'Today · 24 min', people: ['You', 'Sam'], stars: 1, length: 1452,
  lines: [
    { who: 'Sam', at: 12, time: '2:03 PM', text: 'Let’s put the tomatoes by the south wall. They get sun all day there.' },
    { who: 'You', at: 21, time: '2:03 PM', star: true, text: 'Good. I’ll pick up the wood for the beds on Friday.' },
    { who: 'Sam', at: 30, time: '2:03 PM', text: 'Then I’ll bring the soil on Saturday morning.' },
  ],
};

export default {
  title: 'OpenComs: the full tour',
  cover: { scene: 'talk', at: [3, 0.9], big: 'All your agents.\nOne watch.', small: 'The full tour of OpenComs' },
  scenes: [
    {
      id: 'hook', colors: ['#FFD95A', '#FFB82E'], lead: 0.5,
      say: [
        { say: 'Your AI agents do real work now.', show: 'Your AI agents do real work.' },
        { say: "But they live on your computer. And you don't.", show: ['They live on your computer.', 'You don’t.'] },
      ],
      play: (L, end) => ({
        sounds: [],
        frame(s, t) {
          s.place(s.laptop, { x: 1, y: -8.6, z: -6, rx: 0.12, ry: track([[0, -0.55], [end, -0.3]], t) }, t);
          s.laptop.setScreen((x, w, h) => desk(x, w, h, t, [{ agent: 'claude', doing: 'Planning a trip' }, { agent: 'chatgpt', doing: 'Reading a report' }, { agent: 'grok', doing: 'Checking the news' }, { agent: 'openclaw', doing: 'Sorting your mail' }], s.logos));
          s.look({ distance: track([[0, 58], [end, 68]], t), up: 0.1, shift: 1.1 });
        },
      }),
    },
    {
      id: 'meet', colors: ['#B8F0E2', '#4CCBB1'],
      say: [
        { say: 'This is OpenComs. It puts all your agents on your watch, and on your phone.', show: ['OpenComs', 'All your agents, on your wrist'] },
        { say: "Ask them anything. And when they need you, they can reach you, too.", show: ['You reach them.\nThey reach you.'] },
        { say: "Here's how it works, one thing at a time.", show: ['The full tour'] },
      ],
      play(L, end) {
        const turns = [[0, 0], [L[0].at + 2.2, 1], [L[0].at + 3, 2], [L[0].at + 3.8, 3]];
        return {
          sounds: [...ticks(turns), [L[1].at + 2.4, 'message']],
          frame(s, t) {
            const { page, dial } = dialed(turns, t), here = L[1].at + 2.4;
            s.watch.scale.setScalar(1.7);
            s.place(s.watch, { x: -3.6, y: -2.2, z: 5, rx: -0.06, ry: track([[0, 0.9], [2, 0.25], [end, 0.1]], t) }, t);
            s.watch.setDial(dial);
            s.showWatch({ t, pages: FOUR, page, replied: t > here ? { agent: 'openclaw', shown: appear(t, here) } : null });
            s.place(s.phone, { x: 4.3, y: 0.6, z: -1, rx: -0.04, ry: track([[0, -0.9], [2.4, -0.3], [end, -0.22]], t) }, t + 1);
            s.showPhone({ t, screen: 'home', agent: 'openclaw', unread: t > here, chat: [{ me: true, text: 'Tell me when the parcel is out for delivery.' }, { text: 'I will.' }, { text: 'It’s on the truck. Between 2 and 4 today.', shown: appear(t, here) }] });
            s.look({ distance: track([[0, 54], [2.4, 46], [end, 43]], t), x: 0 });
          },
        };
      },
    },
    {
      id: 'talk', chapter: 'Talk', colors: ['#FFD95A', '#FFB82E'],
      say: [
        { say: 'Hold anywhere on the watch, and talk.', show: ['Hold. Ask.', 'Anywhere on the screen'] },
        { voice: 'you', say: Q, gap: 0.9 },
        { say: "Let go, and it's sent.", show: 'Let go.', gap: 0.35 },
        { voice: 'agent', say: A, gap: 0.8, show: ['There’s your answer.'] },
        { say: 'You can read it, or just listen.', show: ['Read it.\nOr just listen.'], gap: 0.5 },
      ],
      play(L, end) {
        const ask = spoken(L[1], L[3], { agent: 'claude', said: Q, reply: A }), moves = [hold(ask)];
        return {
          sounds: talkSounds(ask),
          frame(s, t) {
            s.place(s.watch, { rx: -0.06, ry: track([[0, -0.75], [1.8, -0.28], [L[2].end, -0.18], [L[3].at + 1.5, 0.08], [end, 0.16]], t) }, t);
            s.showWatch({ t, pages: [talking(t, ask), ...FOUR.slice(1)] });
            s.touch(moves, t, s.watch);
            s.look({ distance: track([[0, 24], [2.2, 17.5], [L[2].end, 17], [L[3].at + 1.5, 14], [end, 13.4]], t) });
          },
        };
      },
    },
    {
      id: 'switch', chapter: 'Switch', colors: ['#8FE3D0', '#3CBFA6'],
      say: [
        { say: 'Each agent has its own page. Turn the dial, and you are talking to the next one.', show: ['One page for each agent'] },
        { say: 'ChatGPT.', show: 'ChatGPT', gap: 0.5 },
        { say: 'Grok.', show: 'Grok', gap: 0.75 },
        { say: 'Or OpenClaw, running on your own machine.', show: ['OpenClaw', 'On your own machine'], gap: 0.75 },
        { say: 'No dial on your watch? Just swipe.', show: ['No dial?\nSwipe.'], gap: 0.6 },
      ],
      play(L, end) {
        const turns = [[0, 0], [L[1].at - 0.1, 1], [L[2].at - 0.1, 2], [L[3].at - 0.1, 3]], moves = strokes(turns), change = L[4].at - 0.3;
        const swipes = [L[4].at + 1, L[4].at + 2.1];
        return {
          sounds: [...ticks(turns), [change, 'whoosh'], ...swipes.map((a) => [a + 0.3, 'tick'])],
          frame(s, t) {
            const { page, dial } = dialed(turns, t), k = track([[change, 0], [change + 0.9, 1]], t);
            if (k < 1) {
              s.place(s.watch, { y: -11 * k, z: -3 * k, rx: -0.08, ry: track([[0, 0.7], [1.8, 0.2], [L[3].at, -0.15], [end, -0.3]], t) }, t);
              s.watch.setDial(dial);
              s.showWatch({ t, pages: FOUR, page });
              s.touch(moves, t, s.watch, dial);
            }
            if (k > 0) {
              const run = swipes.map((a) => (t < a ? null : swipe(t - a))), moved = run.reduce((n, r) => n + (r?.moved ?? 0), 0);
              s.place(s.slim, { x: 10 * (1 - k), rx: -0.06, ry: track([[change, -0.9], [change + 1.2, -0.15], [end, 0.05]], t) }, t);
              s.showSlim({ t, pages: FOUR, page: clamp(moved, 0, 2) });
              const now = run.findLast((r) => r), a = swipes[run.lastIndexOf(now)];
              if (now && t - a < 1.05) { s.finger.visible = true; s.finger.touch(s.slim, now.u, now.v, now.lift * track([[a, 1], [a + 0.6, 1], [a + 1.05, 6]], t)); }
            }
            s.look({ distance: track([[0, 23], [2, 17], [change, 15.5], [change + 1.2, 16], [end, 15]], t) });
          },
        };
      },
    },
    {
      id: 'more', chapter: 'Long answers', colors: ['#FFC9A8', '#FF9A62'],
      say: [
        { say: 'On the watch, answers stay short. If there is more to read, you get a More button.', show: ['Short on the watch'] },
        { say: 'Or tap the phone, and the same chat opens there, with everything in it.', show: ['The rest, on your phone', 'Same chat, one tap'], gap: 0.4 },
      ],
      play(L, end) {
        const page = { agent: 'claude', stage: 'reply', reply: LONG, more: true, scroll: 0 }, tap = L[1].at + 1.05, go = tap + 0.5;
        const moves = [{ t: tap, at: onWatch({ pages: [page] }, 'phone'), name: 'phone' }];
        return {
          sounds: [[tap, 'tap'], [go, 'whoosh']],
          frame(s, t) {
            const k = track([[go, 0], [go + 1, 1]], t);
            s.watch.scale.setScalar(lerp(1.6, 1.35, k));
            s.place(s.watch, { x: -5.4 * k, y: -3.6 * k, z: 5 * k, rx: -0.06, ry: track([[0, -0.6], [1.8, -0.15], [go, 0], [end, 0.25]], t) }, t);
            s.showWatch({ t, pages: [{ ...page, scroll: track([[2.2, 0], [4.4, 1]], t) }, ...FOUR.slice(1)], press: pressed(moves, t) });
            s.touch(moves, t, s.watch);
            if (k > 0) {
              s.place(s.phone, { x: 2.4 + 12 * (1 - k), y: 0, rx: -0.04, ry: track([[go, -1], [go + 1.4, -0.22], [end, -0.12]], t) }, t);
              s.showPhone({ t, screen: 'home', agent: 'claude', chat: [{ me: true, text: 'Which day is best for the lake hike?', watch: true }, { text: WHOLE }] });
            }
            s.look({ distance: track([[0, 36], [1.8, 25], [go, 24], [go + 1.1, 43], [end, 40]], t) });
          },
        };
      },
    },
    {
      id: 'ask', chapter: 'Approve', colors: ['#A5E6A0', '#56C271'],
      say: [
        { say: 'Some jobs need your OK first. Say an agent wants to send an email.', show: ['Some jobs need your OK'] },
        { say: 'Your watch taps your wrist. You see who it is for, and every word of it.', show: ['Read it first', 'Turn the dial to see the rest'], gap: 0.5 },
        { say: 'Then you decide. Deny. Or allow.', show: ['You decide.'], gap: 0.4 },
        { say: 'The same request is on your phone, if that is closer.', show: ['On your phone, too'], gap: 1.1 },
        { say: 'Not every agent can ask. For those that can, you choose how much they may do alone.', show: ['You set the limits', 'For each agent that can ask'], gap: 0.4 },
      ],
      play(L, end) {
        const r = request({ ask: mail, agent: MAIL, come: L[1].at - 0.3, read: L[1].at + 1.6, read2: L[1].end + 0.2, tap: L[2].end - 0.1 });
        const go = L[3].at - 0.35, tap = L[3].end - 0.6, ask = { ...mail }, home = { screen: 'home', agent: 'openclaw', ask };
        const moves = [{ on: 'phone', t: tap, at: onPhone(home, 'allow'), name: 'allow' }];
        const mode = L[4].at - 0.1, pick = L[4].end - 1.4;
        return {
          sounds: [...r.sounds, [r.moves.at(-1).t + 0.9, 'done'], [go, 'whoosh'], [tap, 'tap'], [pick, 'tap']],
          frame(s, t) {
            const k = track([[go, 0], [go + 0.9, 1]], t);
            if (k < 1) {
              s.place(s.watch, { x: r.shake(t), y: -11 * k, z: -4 * k, rx: -0.06, ry: track([[0, -0.7], [1.8, -0.25], [L[2].at, 0.05]], t) }, t);
              s.watch.setDial(r.dial(t));
              s.showWatch(r.state(t));
              s.touch(r.moves, t, s.watch, r.dial(t));
            }
            if (k > 0) {
              s.place(s.phone, { x: 9 * (1 - k), rx: -0.04, ry: track([[go, -0.9], [go + 1.3, -0.2], [end, 0.02]], t) }, t);
              s.showPhone({ ...screens([[0, { ...home, chat: [{ me: true, text: 'Ask Sam about Saturday.' }] }], [mode, { screen: 'mode', mode: 'auto' }], [pick, { screen: 'mode', mode: 'ask' }]], t), press: pressed(moves, t) });
              if (t > go + 0.6) s.touch([...moves, { on: 'phone', t: pick, at: onPhone({ screen: 'mode' }, 'ask') }], t, s.phone);
            }
            s.look({ distance: track([[0, 23], [2, 17], [L[1].at + 1, 14.6], [go, 14.6], [go + 1.1, 33], [mode, 25], [end, 28]], t), y: track([[go + 1.1, 0], [mode, -2.4], [mode + 1, 0]], t) });
          },
        };
      },
    },
    {
      id: 'inbox', chapter: 'Messages', colors: ['#FFC6E3', '#F587BE'],
      say: [
        { say: "Big jobs take a while. You don't have to wait for them.", show: ['Big jobs take a while.'] },
        { say: 'When an agent is done, or has a question, it leaves you a message.', show: ['They write to you.', 'When it’s done, or when they’re stuck'] },
        { say: 'Tap a logo to hear it.', show: ['Tap to hear it.'], gap: 0.5 },
        { voice: 'agent', say: 'Your trip notes are ready. I left a packing list, too.', gap: 0.9 },
        { say: 'On your phone, it all lands in one inbox.', show: ['One inbox', 'From every agent'], gap: 0.7 },
      ],
      play(L, end) {
        const from = [{ agent: 'claude', count: 1 }, { agent: 'grok', count: 2 }, { agent: 'openclaw', count: 1 }];
        const come = [L[1].at + 0.2, L[1].at + 1.4, L[1].at + 2.4], tap = L[2].end - 0.1, said = L[3].at - 0.25, go = L[4].at - 0.35;
        const moves = [{ t: tap, at: onWatch({ pages: [{ type: 'messages', from }] }, 'claude', 0.03), name: 'claude' }];
        const row = (agent, text, time, i, o) => ({ agent, text, time, ...o, shown: 1, i });
        return {
          sounds: [...come.map((c) => [c, 'message']), [tap, 'tap'], [said, 'answer'], [go, 'whoosh']],
          frame(s, t) {
            const k = track([[go, 0], [go + 0.9, 1]], t);
            if (k < 1) {
              const there = from.map((m, i) => ({ ...m, shown: appear(t, come[i]) })).filter((m) => m.shown > 0), page = there.length ? track([[tap + 0.2, 0], [tap + 0.5, 1]], t) : 0;
              const talk = t < said ? { agent: 'claude' } : { agent: 'claude', stage: 'reply', from: 'logo', k: (t - said) / 0.35, reply: 'Your trip notes are ready. I left a packing list, too.' };
              s.place(s.watch, { y: -11 * k, z: -4 * k, rx: -0.06, ry: track([[0, 0.7], [1.8, 0.2], [tap, -0.05], [go, -0.15]], t) }, t);
              s.showWatch(there.length ? { t, page, press: pressed(moves, t), count: page === 1 ? 3 : null, pages: [{ type: 'messages', from: there }, talk, ...FOUR.slice(2)] } : { t, pages: FOUR });
              s.touch(moves, t, s.watch);
            }
            if (k > 0) {
              const i = (n) => appear(t, go + 0.5 + n * 0.25);
              s.place(s.phone, { x: 9 * (1 - k), rx: -0.04, ry: track([[go, -0.9], [go + 1.3, -0.2], [end, -0.05]], t) }, t);
              s.showPhone({ t, screen: 'inbox', days: [
                { day: 'Today', mail: [{ agent: 'openclaw', text: 'The plumber can come Tuesday or Thursday. Which one?', time: '2:41 PM', ask: true, shown: i(0) }, { agent: 'grok', text: 'Tickets for the Friday show are out.', time: '1:15 PM', shown: i(1) }, { agent: 'claude', text: 'Your trip notes are ready. I left a packing list, too.', time: '11:02 AM', read: true, shown: i(2) }] },
                { day: 'Yesterday', mail: [{ agent: 'chatgpt', text: 'Here’s the summary of the report you sent.', time: '6:20 PM', read: true, shown: i(3) }] }] });
            }
            s.look({ distance: track([[0, 23], [2, 16.5], [L[2].at, 15], [go, 13.8], [go + 1.1, 33], [end, 28]], t), y: track([[go + 1.1, 0], [end, 2]], t) });
          },
        };
      },
    },
    {
      id: 'phone', chapter: 'On the phone', colors: ['#A9D8FF', '#5AAEF5'],
      say: [
        { say: 'The phone has the same agents, with more room.', show: ['Same agents,\nmore room'] },
        { say: 'Type or talk. Whatever you asked from your wrist is already there.', show: ['Your chats follow you'] },
      ],
      play(L, end) {
        const type = L[1].at - 0.2, draft = 'Move dinner to 8', send = type + 1.7, back = send + 1.3, base = { screen: 'home', agent: 'claude' };
        const moves = [{ on: 'phone', t: send, at: onPhone(base, 'talk'), name: 'talk' }];
        return {
          sounds: [...Array.from(draft, (c, i) => [type + i * 0.085, 'key']), [send, 'tap'], [back, 'answer']],
          frame(s, t) {
            s.place(s.phone, { rx: -0.05, ry: track([[0, -0.8], [1.8, -0.2], [end, 0.1]], t) }, t);
            const sent = appear(t, send + 0.1, 0.25);
            s.showPhone({ t, ...base, press: pressed(moves, t), draft: t < send + 0.1 ? draft.slice(0, Math.max(0, Math.floor((t - type) / 0.085) + 1)) : '', typing: t > send + 0.35 && t < back,
              chat: [{ me: true, text: Q, watch: true }, { text: A }, ...(sent ? [{ me: true, text: draft, shown: sent }] : []), ...(t > back ? [{ text: 'Done. Dinner with Sam is at 8 now.', shown: appear(t, back) }] : [])] });
            s.touch(moves, t, s.phone);
            s.look({ distance: track([[0, 42], [1.8, 31], [end, 27]], t), y: track([[1.8, 0], [L[1].at + 1, -1.2]], t) });
          },
        };
      },
    },
    {
      id: 'record', chapter: 'Record', tag: 'Experimental', colors: ['#FFB3A0', '#F4705C'],
      say: [
        { say: "There's a recorder, too. It's still an experiment.", show: ['Keep what was said.', 'Ask everyone before you record'] },
        { say: 'Tap to start.', show: 'Tap to start.', gap: 0.4 },
        { say: 'Tap Highlight when something matters.', show: ['Highlight what matters.'], gap: 0.7 },
        { say: 'Then stop, and your phone shows who said what, with your highlights. Turning sound into text uses your own Eleven Labs key.', show: ['Who said what', 'Uses your own ElevenLabs key'], gap: 0.7 },
      ],
      play(L, end) {
        const start = L[1].end - 0.2, star = L[2].at + 0.8, stop = L[3].at + 0.1, sure = stop + 0.9, go = sure + 0.7, rec = { seconds: 1, marks: 0 }, pages = [...FOUR.slice(0, 2), { type: 'recorder' }];
        const moves = [
          { t: start, at: onWatch({ pages, page: 2 }, 'record'), name: 'record' }, { t: star, at: onWatch({ recording: rec }, 'highlight'), name: 'highlight' },
          { t: stop, at: onWatch({ recording: rec }, 'stop'), name: 'stop' }, { t: sure, at: onWatch({ recording: { ...rec, stopping: true } }, 'stopNow'), name: 'stopNow' }];
        return {
          sounds: [[start, 'tap'], [star, 'star'], [stop, 'tap'], [sure, 'tap'], [go, 'whoosh'], [go + 0.7, 'done']],
          frame(s, t) {
            const k = track([[go, 0], [go + 0.9, 1]], t);
            if (k < 1) {
              s.place(s.watch, { y: -11 * k, z: -4 * k, rx: -0.06, ry: track([[0, 0.6], [1.6, 0.15], [stop, -0.15]], t) }, t);
              const seconds = t < star - 0.5 ? t - start : t < stop - 0.4 ? 743 + t - star : 1444 + t - stop, on = t > start + 0.3 && t < sure + 0.25;
              s.showWatch({ t, pages: t > sure ? [...pages.slice(0, 2), { type: 'recorder', note: 'Sending to phone…' }] : pages, page: 2, press: pressed(moves, t), recording: on ? { seconds: Math.max(0, seconds), marks: t > star + 0.05 ? 1 : 0, stopping: t > stop + 0.25 } : null });
              s.touch(moves, t, s.watch);
            }
            if (k > 0) {
              s.place(s.phone, { x: 9 * (1 - k), rx: -0.05, ry: track([[go, -0.8], [go + 1.3, -0.2], [end, 0]], t) }, t);
              s.showPhone({ t, ...saved, lines: saved.lines.map((l, i) => ({ ...l, shown: appear(t, go + 0.8 + i * 0.35) })) });
            }
            s.look({ distance: track([[0, 23], [1.8, 16], [go, 14.8], [go + 1.1, 34], [go + 3, 25], [end, 22.5]], t), y: track([[go + 1.1, 0], [go + 3, 2]], t) });
          },
        };
      },
    },
    {
      id: 'setup', chapter: 'Set up', colors: ['#D9C8FF', '#A98BF5'],
      say: [
        { say: 'To connect your computer, you run one command there.', show: ['One command'] },
        { say: 'Then scan the code with your phone.', show: ['One scan'], gap: 0.8 },
        { say: 'Your agents run on that computer, signed in with the plans you already pay for.', show: ['Connected.', 'With the plans you already pay for'], gap: 0.6 },
      ],
      play(L, end) {
        const type = L[0].at + 0.9, code = type + 1.4, go = L[1].at - 0.1, found = L[1].end + 0.1, done = L[2].at - 0.1;
        return {
          sounds: [...Array.from('npx opencoms', (c, i) => [type + i * 0.092, 'key']), [code, 'tick'], [go, 'whoosh'], [found, 'tick'], [done, 'done']],
          frame(s, t) {
            const k = track([[go, 0], [go + 0.9, 1]], t), away = track([[done - 0.2, 0], [done + 0.8, 1]], t);
            s.laptop.scale.setScalar(0.62);
            s.place(s.laptop, { x: lerp(0.5, -1.2, k) + 16 * away, y: -5.6 - 2 * away, z: -4 - 4 * k - 10 * away, rx: 0.12, ry: track([[0, -0.5], [2, -0.2], [go + 1, 0.25]], t) }, t);
            s.laptop.setScreen((x, w, h) => terminal(x, w, h, t, type, code));
            if (k > 0) {
              s.place(s.phone, { x: lerp(17, lerp(7.6, 0, away), k), y: 0, z: 4, rx: -0.04, ry: track([[go, -1], [go + 1.2, -0.25], [end, -0.05]], t) }, t);
              s.showPhone(screens([[0, (d) => ({ screen: 'scanner', camera: seen(d - go), found: part(d, found, 0.2) })], [done - 0.1, { screen: 'connected' }]], t));
            }
            s.look({ distance: track([[0, 64], [2, 52], [go, 50], [go + 1.1, 56], [done, 54], [end, 36]], t), up: track([[0, 0.1], [go + 1, 0.03]], t) });
          },
        };
      },
    },
    {
      id: 'private', chapter: 'Private', colors: ['#C9D6EA', '#8FA6C8'],
      say: [
        { say: 'Messages between your phone and your computer are encrypted. The relay that passes them on cannot read them.', show: ['Sealed on the way', 'The relay can’t read your chats'] },
      ],
      play(L, end) {
        return {
          sounds: [[L[0].at + 1.2, 'tick'], [L[0].at + 3.6, 'whoosh']],
          frame(s, t) {
            s.place(s.phone, { x: -2.4, y: 0.4, z: 3, rx: -0.04, ry: track([[0, 0.7], [1.8, 0.3], [end, 0.2]], t) }, t);
            s.showPhone({ t, screen: 'home', agent: 'claude', chat: [{ me: true, text: Q }, { text: A }] });
            s.laptop.scale.setScalar(0.42);
            s.place(s.laptop, { x: 11, y: -4.4, z: 0, rx: 0.1, ry: track([[0, -0.9], [1.8, -0.45], [end, -0.35]], t) }, t);
            s.laptop.setScreen((x, w, h) => desk(x, w, h, t + 5, [{ agent: 'claude', doing: 'Reading your calendar' }, { agent: 'chatgpt', doing: 'Ready' }, { agent: 'grok', doing: 'Ready' }, { agent: 'openclaw', doing: 'Sorting your mail' }], s.logos));
            s.look({ x: 2.2, distance: track([[0, 62], [1.8, 54], [end, 50]], t) });
          },
          over(s, t) {
            const from = s.project(1.6, 2.6, 3), to = s.project(6.4, 2.4, 0), { x } = s;
            for (let i = 0; i < 2; i++) {
              const q = ((t - L[0].at - 0.9) / 2.2 - i / 2), m = q - Math.floor(q);
              if (q < 0) continue;
              const px = lerp(from[0], to[0], m), py = lerp(from[1], to[1], m) - Math.sin(m * Math.PI) * 60, a = Math.min(1, m * 6, (1 - m) * 6);
              x.globalAlpha = a; sealed(x, px, py, 62); x.globalAlpha = 1;
            }
          },
        };
      },
    },
    {
      id: 'need', chapter: 'What you need', colors: ['#FFE6A6', '#F7C64B'],
      say: [
        { say: 'You need an Android phone, a computer that stays on, and a Wear OS watch, if you want it on your wrist.', show: ['Android phone.\nComputer.\nWear OS watch.', 'The watch is optional'] },
        { say: "It's an early test version, so things still change. And it's open source: read it, run it, or add your own agent.", show: ['Early, and open source', 'Read it. Run it. Add to it.'], gap: 0.5 },
      ],
      play: (L, end) => ({
        sounds: [[L[0].at, 'tick'], [L[0].at + 1.3, 'tick'], [L[0].at + 2.8, 'tick']],
        frame(s, t) {
          const up = (at) => easeOut(part(t, at, 0.7));
          const a = up(L[0].at - 0.2), b = up(L[0].at + 1.1), c = up(L[0].at + 2.6), { page } = dialed([[0, 0], [L[1].at + 1, 1], [L[1].at + 2.4, 2], [L[1].at + 3.8, 3]], t);
          s.place(s.phone, { x: -5.4, y: -24 * (1 - a) + 0.6, z: 1, ry: 0.28, rx: -0.03 }, t);
          s.showPhone({ t, screen: 'welcome', agent: 'claude' });
          s.laptop.scale.setScalar(0.62);
          s.place(s.laptop, { x: 6.5, y: -26 * (1 - b) - 1.2, z: -8, rx: 0.1, ry: -0.3 }, t + 1);
          s.laptop.setScreen((x, w, h) => desk(x, w, h, t + 5, [{ agent: 'claude', doing: 'Planning a trip' }, { agent: 'chatgpt', doing: 'Reading a report' }, { agent: 'grok', doing: 'Checking the news' }, { agent: 'openclaw', doing: 'Sorting your mail' }], s.logos));
          s.watch.scale.setScalar(1.35);
          s.place(s.watch, { x: 3.2, y: -20 * (1 - c) - 4, z: 6, ry: -0.15, rx: -0.08 }, t + 2);
          s.showWatch({ t, pages: FOUR, page });
          s.look({ distance: track([[0, 66], [end, 60]], t), shift: 1.05, x: 1 });
        },
      }),
    },
    {
      id: 'end', colors: ['#FFE6A6', '#F7C64B'], cut: true, lead: 0.9, tail: 5.2,
      say: [{ say: 'OpenComs. Your agents, on your wrist.' }],
      ends: 0,
      play: () => ({ sounds: [], frame(s) { s.look({}); } }),
    },
  ],
};
