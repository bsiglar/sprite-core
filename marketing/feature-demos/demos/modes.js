import { onPhone, onWatch, pressed, screens, track } from '../stage.js';
import { appear } from '../steps.js';

const D = 0.25; // from a tap to the next screen
const claude = 2.4, leave = 5.3, come = 6.3, allow = 9.9, back = 11, auto = 12.9, full = 15.6, cancel = 18.7, out = 20.6, chatgpt = 21.7;
const page = (t) => ({ screen: 'agent', model: 'Sonnet 5.6', thinking: 'Low', mode: t < auto + 0.1 ? 'ask' : 'auto', confirm: appear(t, full + 0.12, 0.25) * (1 - appear(t, cancel + 0.12, 0.25)) });
const list = [
  [0, { screen: 'settings', scroll: 0 }],
  [claude + D, (d) => page(claude + D + d)],
  [out + D, { screen: 'settings', scroll: 0 }],
  [chatgpt + D, { screen: 'agent', agent: 'chatgpt', name: 'Codex', model: 'Same as on your computer', thinking: 'Same as on your computer', mode: 'ask' }],
];
const ask = { from: 'Claude', title: 'Write a file', about: 'trip/packing-list.md', text: 'Rain jacket, walking shoes, charger, passport, sun cream.' };
const scroll = [[0, 0], [7.4, 0], [8.2, 0.5], [8.6, 0.5], [9.3, 1]];

export default {
  id: 'modes', title: 'Ask, Auto or Full auto', duration: 26.4, end: 24.2, colors: ['#B9EEF2', '#4FC3CF'],
  captions: [
    [0.2, 2.4, 'How much may it do by itself?'], [2.6, 5.3, 'Ask.', 'You decide each time.'], [5.6, 9.2, 'It stops and waits for you.'], [9.3, 11, 'You say yes.'],
    [11.3, 15.1, 'Auto.', 'You decide only what its safety check stops.'], [15.2, 18.4, 'Full auto.', 'Nothing is checked, so the app warns you first.'], [18.5, 20.4, 'Not sure? Cancel.'], [20.6, 24.3, 'Each agent gets its own.'],
  ],
  sounds: [...[claude, auto, full, cancel, out, chatgpt].map((t) => [t, 'tap']), [leave, 'whoosh'], [come + 0.1, 'buzz'], [7.55, 'tick'], [7.8, 'tick'], [8.05, 'tick'], [8.75, 'tick'], [9.0, 'tick'], [allow, 'tap'], [allow + 0.6, 'done'], [back, 'whoosh']],
  make() {
    const phone = (t, name, state, beside) => ({ t, at: onPhone(state, name, beside), name, on: 'phone' });
    this.moves = [
      phone(claude, 'claude', list[0][1]),
      { t: 7.4, until: 8.2, turn: true, base: 0, by: 0.75, on: 'watch' }, { t: 8.6, until: 9.3, turn: true, base: 0.75, by: 0.75, on: 'watch' },
      { t: allow, at: onWatch({ pages: [{ agent: 'claude' }], ask: { ...ask, scroll: 1 } }, 'allow'), name: 'allow', on: 'watch' },
      phone(auto, 'auto', page(auto), 0.05), phone(full, 'full', page(full), 0.05), phone(cancel, 'cancel', page(cancel), 0.08), phone(out, 'back', page(out), 0.01), phone(chatgpt, 'chatgpt', list[0][1]),
    ];
  },
  frame(s, t) {
    const away = track([[leave, 0], [leave + 0.8, 1], [back, 1], [back + 0.8, 0]], t), dial = track(scroll, t) * 1.5;
    s.place(s.phone, { y: -34 * away, rx: -0.05, ry: track([[0, -0.75], [1.5, -0.16], [leave, -0.05], [back, 0.5], [back + 1, 0.1], [22, -0.1]], t) }, t);
    s.phone.visible = away < 1;
    s.showPhone({ ...screens(list, t), press: pressed(this.moves, t) });
    if (away > 0) {
      const buzz = t > come + 0.1 && t < come + 0.6 ? Math.sin(t * 150) * 0.03 : 0, shown = appear(t, come + 0.1, 0.25) * (1 - appear(t, allow + 0.6, 0.3));
      s.place(s.watch, { x: buzz, y: 16 * (1 - away), rx: -0.06, ry: track([[leave, -0.8], [come, -0.15], [back, 0.1]], t) }, t);
      s.watch.setDial(dial);
      s.showWatch({ t, pages: [{ agent: 'claude' }], ask: shown > 0 ? { ...ask, scroll: track(scroll, t), shown, note: t > allow + 0.25 ? 'Sending…' : null } : null, press: pressed(this.moves, t) });
    }
    s.touch(this.moves, t, s.phone, dial);
    s.look({ low: 1 - away, distance: track([[0, 43], [1.6, 32], [leave, 30], [leave + 0.8, 15], [back, 15], [back + 0.8, 31], [16, 29], [24, 32]], t) });
  },
};
