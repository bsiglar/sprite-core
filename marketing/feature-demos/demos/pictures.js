import { onPhone, part, pressed, screens, track } from '../stage.js';
import { appear } from '../steps.js';

const D = 0.25;
const add = 2.2, photos = 3.6, there = 4.3, send = 7.4, reply = 9.7, send2 = 15.6, reply2 = 17.3, open = 19;
const typed = (words, from, len) => (t) => words.slice(0, Math.round(words.length * part(t, from, len)));
const first = typed('When to water these?', 5, 1.7), second = typed('Save that as a file', 14, 1.1);

/** Three plants on a shelf, drawn here so it's nobody's photo. */
function plants(x, w, h) {
  const u = w / 270;
  x.save(); x.scale(u, h / 180);
  x.fillStyle = '#F3DFC1'; x.fillRect(0, 0, 270, 180);
  x.fillStyle = '#FBF1DF'; x.beginPath(); x.arc(206, 44, 24, 0, 7); x.fill();
  x.fillStyle = '#B98556'; x.fillRect(0, 146, 270, 34);
  const pot = (cx, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(cx - 25, 108); x.lineTo(cx + 25, 108); x.lineTo(cx + 18, 150); x.lineTo(cx - 18, 150); x.fill(); };
  const leaf = (cx, cy, a, l, wide, c) => { x.save(); x.translate(cx, cy); x.rotate(a); x.fillStyle = c; x.beginPath(); x.ellipse(0, -l / 2, wide, l / 2, 0, 0, 7); x.fill(); x.restore(); };
  [-1.15, -0.75, -0.35, 0.05, 0.45, 0.85, 1.2].forEach((a, i) => leaf(56, 110, a, 62 - Math.abs(a) * 8, 7, i % 2 ? '#3E8E5A' : '#58A86F'));
  x.fillStyle = '#4C9A66'; x.beginPath(); x.roundRect(121, 46, 28, 66, 14); x.roundRect(105, 66, 13, 28, 6); x.roundRect(152, 58, 13, 28, 6); x.rect(112, 84, 12, 9); x.rect(146, 76, 12, 9); x.fill();
  for (const [a, b, r] of [[214, 78, 15], [198, 92, 13], [230, 92, 13], [206, 100, 12], [222, 101, 12]]) { x.fillStyle = '#6DBB5E'; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }
  pot(56, '#D9694A'); pot(135, '#4F6D8F'); pot(214, '#E9B44C');
  x.restore();
}
const table = [['Plant', 'Water', 'Light'], ['Fern', 'Twice a week', 'Shade'], ['Cactus', 'Once a month', 'Sun'], ['Basil', 'Every day', 'Sun']];
const doc = { screen: 'document', name: 'watering-plan.md', title: 'Watering plan', list: [['Fern', ': twice a week'], ['Cactus', ': once a month'], ['Basil', ': every day']], table: null };

function chat(t) {
  const out = [{ me: true, text: 'What’s left on my calendar today?', watch: true }, { text: 'Two things left today: a dentist visit at 3, and dinner with Sam at 7.' }];
  if (t > send + 0.1) out.push({ me: true, text: 'When to water these?', picture: plants, shown: appear(t, send + 0.1) });
  if (t > reply) out.push({ text: 'A fern, a cactus and basil.', table, rows: 4 * part(t, reply + 0.4, 1.2) + 0.001, shown: appear(t, reply) });
  if (t > send2 + 0.1) out.push({ me: true, text: 'Save that as a file', shown: appear(t, send2 + 0.1) });
  if (t > reply2) out.push({ text: 'Here it is.', file: { name: 'watering-plan.md', size: '92 B' }, shown: appear(t, reply2) });
  const waiting = (t > send + 0.5 && t < reply) || (t > send2 + 0.5 && t < reply2);
  return {
    screen: 'home', files: true, chat: out, typing: waiting,
    add: appear(t, add + 0.1, 0.25) * (1 - appear(t, there, 0.25)), picture: t > there && t < send + 0.1 ? plants : null, tile: appear(t, there, 0.25),
    draft: t < send + 0.1 ? first(t) : t < send2 + 0.1 ? second(t) : '',
  };
}
const steps = [[0, (d) => chat(d)], [open + D, doc]];
const keys = (words, from, len) => Array.from({ length: words }, (_, i) => [from + (i * len) / words, 'key']);

export default {
  id: 'pictures', title: 'Pictures, tables and files', duration: 25, end: 22.8, colors: ['#FFDDB0', '#FBA35C'],
  captions: [
    [0.2, 2.2, 'Show your agent a picture.'], [2.4, 4.3, 'Camera, photos or files.'], [4.5, 7.7, 'Ask about it.'], [7.9, 13.5, 'Get a table you can read.'],
    [13.7, 16.9, 'Want to keep it?', 'Ask for a file.'], [17.1, 19, 'It comes back in the chat.'], [19.2, 22.9, 'Open it right there.'],
  ],
  sounds: [[add, 'tap'], [photos, 'tap'], [there, 'message'], ...keys(14, 5, 1.7), [send, 'tap'], [reply, 'answer'], ...keys(11, 14, 1.1), [send2, 'tap'], [reply2, 'answer'], [open, 'tap']],
  make() {
    const phone = (t, name, beside) => ({ t, at: onPhone(chat(t), name, beside), name, on: 'phone' });
    this.moves = [phone(add, 'add', 0.02), phone(photos, 'Photos', 0.05), phone(send, 'talk', 0.02), phone(send2, 'talk', 0.02), phone(open, 'file', 0.12)];
  },
  frame(s, t) {
    s.place(s.phone, { rx: -0.05, ry: track([[0, 0.75], [1.5, 0.16], [8, 0.05], [14, -0.12], [22, 0.05]], t) }, t);
    s.showPhone({ ...screens(steps, t), press: pressed(this.moves, t) });
    s.touch(this.moves, t, s.phone);

    s.look({ low: 1, y: track([[1.6, 0], [2.4, -1.6], [8, -1.6], [open, -1.2], [open + 0.8, 2.4]], t), distance: track([[0, 43], [1.6, 32], [2.6, 27], [9.4, 27], [10.6, 24], [13.4, 24], [14, 27], [open, 27], [open + 1, 24]], t) });
  },
};
