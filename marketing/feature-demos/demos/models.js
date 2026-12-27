import { onPhone, pressed, screens, track, part } from '../stage.js';
import { appear, talking, talkSounds } from '../steps.js';

const D = 0.25, T = 0.45; // from a tap to the next screen; a tick first shows where it went
const claude = 2.3, model = 4.3, sonnet = 6, thinking = 7.9, low = 9.5, leave = 10.9, back = 18, again = 19.2, opus = 20.8;
const talk = { agent: 'claude', down: 12.2, words: 12.7, up: 14.3, answer: 15.1, said: 'How long do I boil an egg?', reply: 'Seven minutes for a soft one, ten for a firm one.' };
const page = (m, thinks) => ({ screen: 'agent', model: m, thinking: thinks, mode: 'ask', scroll: 35 });
const models = [{ id: 'usual', name: 'Same as on your computer', about: 'Opus 5.6' }, { id: 'opus', name: 'Opus 5.6', about: 'Most capable for complex work' }, { id: 'sonnet', name: 'Sonnet 5.6', about: 'Best for everyday tasks', best: true }, { id: 'haiku', name: 'Haiku', about: 'Fastest for quick answers' }];
const efforts = [{ id: 'usual', name: 'Same as on your computer' }, { id: 'low', name: 'Low', best: true }, { id: 'medium', name: 'Medium' }, { id: 'high', name: 'High' }];
/** The list, open since [from], where [id] is tapped at [at] */
const choose = (title, hint, list, was, id, from, at) => (d) => ({ screen: 'tune', title, hint, list, was, on: from + d < at + 0.08 ? was : id, turn: from + d < at + 0.08 ? 1 : part(from + d, at + 0.08, 0.15) });
const pick = (was, id, from, at) => choose('Model', 'What Claude answers with', models, was, id, from, at);
const steps = [
  [0, { screen: 'settings' }],
  [claude + D, page('Opus 5.6', 'High')],
  [model + D, pick('opus', 'sonnet', model + D, sonnet)],
  [sonnet + T, page('Sonnet 5.6', 'High')],
  [thinking + D, choose('Thinking', 'Claude answers faster with less', efforts, 'high', 'low', thinking + D, low)],
  [low + T, page('Sonnet 5.6', 'Low')],
  [again + D, pick('sonnet', 'opus', again + D, opus)],
  [opus + T, page('Opus 5.6', 'Low')],
];

export default {
  id: 'models', title: 'Choose the model', duration: 25, end: 22.8, colors: ['#CBD5FF', '#8397F5'],
  captions: [
    [0.2, 2.2, 'Pick what your agent thinks with.'], [2.4, 4.2, 'Open its page.'], [4.4, 7.4, 'Choose a model.'], [7.6, 10.8, 'Choose how long it thinks.', 'Less thinking, faster answers.'],
    [11.2, 14.8, 'Small question.'], [15, 17.9, 'Short answer.'], [18.2, 22.9, 'Big job?', 'Switch back in two taps.'],
  ],
  sounds: [...[claude, model, sonnet, thinking, low, again, opus].map((t) => [t, 'tap']), [leave, 'whoosh'], ...talkSounds(talk), [back, 'whoosh']],
  make() {
    const phone = (t, name, beside = 0.15) => { const [at, s] = steps.findLast(([from]) => t >= from); return { t, at: onPhone(typeof s === 'function' ? s(t - at) : s, name, beside), name, on: 'phone' }; };
    this.moves = [
      phone(claude, 'claude'), phone(model, 'model', 0.1), phone(sonnet, 'sonnet', -0.08), phone(thinking, 'thinking', 0.1), phone(low, 'low', -0.08),
      { t: talk.down, until: talk.up, at: [0.62, 0.66], on: 'watch' }, phone(again, 'model', 0.1), phone(opus, 'opus', 0.1),
    ];
  },
  frame(s, t) {
    const away = track([[leave, 0], [leave + 0.8, 1], [back, 1], [back + 0.8, 0]], t);
    s.place(s.phone, { y: -34 * away, rx: -0.05, ry: track([[0, 0.75], [1.5, 0.14], [leave, -0.1], [back, -0.5], [back + 1, -0.08]], t) }, t);
    s.phone.visible = away < 1;
    s.showPhone({ ...screens(steps, t), press: pressed(this.moves, t) });
    if (away > 0) {
      s.place(s.watch, { y: 16 * (1 - away), rx: -0.06, ry: track([[leave, 0.8], [leave + 1.2, 0.12], [back, -0.1]], t) }, t);
      s.showWatch({ t, pages: [talking(t, talk), { agent: 'chatgpt' }, { agent: 'grok' }], page: 0 });
    }
    s.touch(this.moves, t, s.phone);
    s.look({ low: 1 - away, distance: track([[0, 43], [1.6, 32], [leave, 29], [leave + 0.8, 15], [back, 14], [back + 0.8, 31], [22, 30]], t) });
  },
};
