// One made-up day, from the first coffee to the sofa. The color of the sky goes along.
import { MAIL, appear, clamp, easeOut, hold, onWatch, part, pressed, request, spoken, talkSounds, talking, track } from '../film.js';

const DARK = '#F4F1FF';
const OTHERS = [{ agent: 'chatgpt' }, { agent: 'grok' }, { agent: 'openclaw' }];
/** A scene that is a question and an answer. */
const chat = ({ q, a, agent, said, reply, slim, turn = -1, pages }) => (L, end) => {
  const ask = spoken(L[q], L[a], { agent, said, reply }), moves = [hold(ask)];
  return {
    sounds: talkSounds(ask),
    frame(s, t) {
      const d = slim ? s.slim : s.watch;
      s.place(d, { rx: -0.06, ry: track([[0, 0.7 * turn], [1.8, 0.25 * turn], [end, -0.12 * turn]], t) }, t);
      (slim ? s.showSlim : s.showWatch).call(s, { t, pages: [talking(t, ask), ...(pages ?? OTHERS)] });
      s.touch(moves, t, d);
      s.look({ distance: track([[0, 23], [2, 17], [L[a].at, 15.5], [end, 14]], t) });
    },
  };
};
const mail = { from: 'Mail', title: 'Send an email', to: 'sam@example.com', text: 'Hi Sam, are we still on for Saturday at 9? I’ll bring the coffee if you bring the map.' };
const MORNING = 'Three things. A call at 10, lunch with Noa at 12:30, and the rent is due today.', TRAINS = 'Your train options are ready. The 8:15 is the cheapest, and it’s direct.';

export default {
  title: 'A day with AI agents on your wrist',
  cover: { scene: 'morning', at: [2, 1.5], big: 'A day with agents on your wrist' },
  scenes: [
    {
      id: 'morning', part: '7:40, coffee', tag: 'An example day', colors: ['#FFE3C2', '#FFB98A'],
      say: [
        { say: 'Twenty to eight. One hand is busy with coffee.', show: ['7:40', 'Coffee first'] },
        { voice: 'you', say: 'What does my day look like?', gap: 1 },
        { voice: 'agent', say: 'Three things. A call at ten, lunch with Noa at twelve thirty, and the rent is due today.', gap: 1 },
      ],
      play: chat({ q: 1, a: 2, agent: 'claude', said: 'What does my day look like?', reply: MORNING }),
    },
    {
      id: 'task', part: '9:55, hand it off', colors: ['#FFF0B0', '#FFD24D'],
      say: [
        { say: 'Five to ten. There is a call in five minutes, and one more thing to hand off.', show: ['9:55', 'Hand it off'] },
        { voice: 'you', say: 'Find three trains for Saturday morning, and message me when you have them.', gap: 1 },
        { voice: 'agent', say: "I'm on it. I'll leave you a message.", gap: 0.9 },
        { say: 'And you get on with your day.', gap: 0.5, show: ['Done. On with your day.'] },
      ],
      play: chat({ q: 1, a: 2, agent: 'openclaw', turn: 1, said: 'Find three trains for Saturday morning, and message me when you have them.', reply: 'I’m on it. I’ll leave you a message.', pages: [{ agent: 'claude' }, ...OTHERS.slice(0, 2)] }),
    },
    {
      id: 'lunch', part: '12:50, a request at lunch', colors: ['#C9F2C4', '#6CCB7F'],
      say: [
        { say: 'Lunch. Your watch taps your wrist.', show: ['12:50', 'Lunch'] },
        { say: 'An agent has written to Sam for you, and wants your OK. A quick look.', show: ['A quick look…'], gap: 0.5 },
        { say: 'And off it goes. Your phone never left your pocket.', show: ['Off it goes.', 'Your phone stayed in your pocket'], gap: 1.1 },
      ],
      play(L, end) {
        const r = request({ ask: mail, agent: MAIL, come: L[0].at + 0.8, read: L[1].at + 0.6, read2: L[1].end - 0.4, tap: L[1].end + 0.45 });
        return {
          sounds: [...r.sounds, [L[2].at + 0.1, 'done']],
          frame(s, t) {
            s.place(s.watch, { x: r.shake(t), rx: -0.06, ry: track([[0, -0.7], [1.8, -0.25], [end, 0.15]], t) }, t);
            s.watch.setDial(r.dial(t));
            s.showWatch(r.state(t));
            s.touch(r.moves, t, s.watch, r.dial(t));
            s.look({ distance: track([[0, 23], [2, 17], [L[1].at + 0.6, 14.6], [end, 15.5]], t) });
          },
        };
      },
    },
    {
      id: 'trains', part: '15:10, a message', colors: ['#BDE6FF', '#6BB8F2'],
      say: [
        { say: 'Ten past three. The trains are waiting for you.', show: ['3:10', 'A message'] },
        { voice: 'agent', say: "Your train options are ready. The eight fifteen is the cheapest, and it's direct.", gap: 1.5 },
      ],
      play(L, end) {
        const from = [{ agent: 'openclaw', count: 1 }], come = 1.2, tap = L[0].end + 0.45, said = L[1].at - 0.25;
        const moves = [{ t: tap, at: onWatch({ pages: [{ type: 'messages', from }] }, 'openclaw', 0.05), name: 'openclaw' }];
        return {
          sounds: [[come, 'message'], [tap, 'tap'], [said, 'answer']],
          frame(s, t) {
            const talk = t < said ? { agent: 'openclaw' } : { agent: 'openclaw', stage: 'reply', from: 'logo', k: (t - said) / 0.35, reply: TRAINS };
            const there = t > come ? [{ type: 'messages', from: [{ ...from[0], shown: appear(t, come) }] }] : [{ agent: 'claude' }];
            s.place(s.watch, { rx: -0.06, ry: track([[0, 0.7], [1.8, 0.2], [end, -0.15]], t) }, t);
            s.showWatch({ t, page: track([[tap + 0.2, 0], [tap + 0.5, 1]], t), press: pressed(moves, t), pages: [...there, talk, { agent: 'chatgpt' }, { agent: 'grok' }] });
            s.touch(moves, t, s.watch);
            s.look({ distance: track([[0, 23], [2, 16.5], [end, 14]], t) });
          },
        };
      },
    },
    {
      id: 'cook', part: '18:30, dinner', colors: ['#FFC2A6', '#F0785A'],
      say: [
        { say: 'Half past six. Dinner, and both hands are full.', show: ['6:30', 'Dinner time'] },
        { voice: 'you', say: 'How long do I roast carrots?', gap: 1 },
        { voice: 'agent', say: 'About 25 minutes at 200 degrees Celsius. Turn them once, halfway.', gap: 1 },
        { say: 'A different watch, by the way. No dial, same app.', show: ['Another watch, same app'], gap: 0.6 },
      ],
      play: chat({ q: 1, a: 2, agent: 'chatgpt', slim: true, said: 'How long do I roast carrots?', reply: 'About 25 minutes at 200 °C. Turn them once, halfway.', pages: [{ agent: 'claude' }, ...OTHERS.slice(1)] }),
    },
    {
      id: 'sofa', part: '21:30, the sofa', colors: ['#3B3470', '#1B1840'], ink: DARK,
      say: [
        { say: 'Half past nine. On the sofa, you open your phone.', show: ['9:30', 'The sofa'] },
        { say: 'Everything your agents did today is in one place.', show: ['Your day, in one inbox'], gap: 0.4 },
        { say: 'Several agents. One app. And most of the day, you never sat at a desk.', show: ['Several agents.\nOne app.'], gap: 0.6 },
      ],
      play(L, end) {
        const i = (n) => appear(t0, L[0].at + 1.2 + n * 0.3); let t0 = 0;
        return {
          sounds: [0, 1, 2, 3].map((n) => [L[0].at + 1.2 + n * 0.3, 'tick']),
          frame(s, t) {
            t0 = t; s.phone.clock = '21:30';
            s.place(s.phone, { rx: -0.05, ry: track([[0, -0.8], [1.8, -0.2], [end, 0.08]], t) }, t);
            s.showPhone({ t, screen: 'inbox', days: [{ day: 'Today', mail: [
              { agent: 'grok', text: 'Rain on Saturday from 5 PM. The morning stays dry.', time: '8:05 PM', shown: i(0) },
              { agent: 'openclaw', text: TRAINS, time: '3:08 PM', read: true, shown: i(1) },
              { agent: MAIL, text: 'Sam says yes to Saturday at 9.', time: '1:22 PM', read: true, shown: i(2) },
              { agent: 'claude', text: 'Reminder: the rent is due today.', time: '12:00 PM', read: true, shown: i(3) }] }] });
            s.look({ distance: track([[0, 42], [1.8, 31], [end, 26]], t), y: track([[1.8, 0], [end, 2]], t) });
          },
        };
      },
    },
    { id: 'end', colors: ['#3B3470', '#1B1840'], cut: true, ends: 0, lead: 0.9, tail: 5.2, say: [{ say: 'OpenComs. Your agents, on your wrist.' }], play: () => ({ sounds: [], frame(s) { s.look({}); } }) },
  ],
};
