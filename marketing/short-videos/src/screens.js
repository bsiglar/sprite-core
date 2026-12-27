// The moments of the app these videos show, on top of the shared drawings in marketing/app-screens.
import { loadScreens as load, MONO } from '../../app-screens/lib.js';
import { drawPhone } from '../../app-screens/phone.js';
import { drawWatch } from '../../app-screens/watch.js';
import { drawButton, drawCover, drawCoverTalk, drawModels, drawViewer } from './more-screens.js';
import { INK, WHT, YEL, mix, rnd } from './stage.js';

// Only agents that have really answered through OpenComs (`works` in marketing/works-with/list.json).
export const AGENTS = ['claude', 'chatgpt', 'grok', 'codex', 'openclaw'];
export const NAMES = { claude: 'Claude', chatgpt: 'ChatGPT', grok: 'Grok', codex: 'Codex', openclaw: 'OpenClaw' };
/** Each agent's slide. */
export const SLIDES = { claude: '#D9684A', chatgpt: '#0E8F6E', grok: '#4A5568', codex: '#3E6FE0', openclaw: '#C9343B' };
const MAIL = { from: 'Claude', title: 'Send an email', to: 'sam@example.com', about: "Email about Saturday's drive", text: "Hi Sam, are we still on for Saturday at 9? I'll bring the coffee if you bring the map." };
let show = { logos: true };
export const loadScreens = o => { show = o; return load({ root: '/' }); };

/** An ornament, not a code that opens anything. */
function code(x, cx, cy, size) {
  const N = 21, z = size / N; x.fillStyle = WHT; x.beginPath(); x.roundRect(cx - size * .57, cy - size * .57, size * 1.14, size * 1.14, size * .06); x.fill(); x.fillStyle = INK;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const eye = (a, b) => i >= a && i < a + 7 && j >= b && j < b + 7, gap = (a, b) => i >= a - 1 && i < a + 8 && j >= b - 1 && j < b + 8, spots = [[0, 0], [14, 0], [0, 14]];
    let on = rnd(i * 31 + j * 7) > .52; const s = spots.find(([a, b]) => eye(a, b));
    if (s) { const a = i - s[0], b = j - s[1]; on = a === 0 || a === 6 || b === 0 || b === 6 || (a > 1 && a < 5 && b > 1 && b < 5); } else if (spots.some(([a, b]) => gap(a, b))) on = false;
    if (on) x.fillRect(cx - size / 2 + i * z, cy - size / 2 + j * z, z + .6, z + .6);
  }
}

/** Everything a video can put on a screen. Each returns where the buttons are, for the finger. */
export const screens = ctx => {
  const watch = s => drawWatch(ctx, s, show), phone = s => drawPhone(ctx, s, show);
  const one = (a, p, more) => watch({ pages: AGENTS.map(agent => agent === a ? { agent, ...p } : { agent }), page: AGENTS.indexOf(a), ...more });
  return {
    /** Any moment, as marketing/app-screens describes it. */
    watch, phone,
    viewer: s => drawViewer(ctx, s), models: s => drawModels(ctx, s), button: s => drawButton(ctx, s), cover: s => drawCover(ctx, { logos: show.logos, ...s }), coverTalk: s => drawCoverTalk(ctx, { logos: show.logos, ...s }),
    /** From one agent's page to the next: `k` 0 to 1. */
    face: (from, to = from, k = 1) => one(to, {}, { page: mix(AGENTS.indexOf(from), AGENTS.indexOf(to), k) }),
    listening: (a, level) => one(a, { listening: true, level }),
    you: (a, said, saidShown, level, k) => one(a, { listening: true, level, stage: 'you', from: 'logo', k, said, saidShown }),
    thinking: (a, said, t) => one(a, { stage: 'you', said }, { t }),
    reply: (a, reply, said, k) => one(a, { stage: 'reply', from: 'you', k, said, reply }),
    approval: (scroll, press, shown) => watch({ pages: [{ agent: 'claude' }], ask: { ...MAIL, scroll, shown }, press: { allow: press } }),
    record: press => watch({ pages: [...AGENTS.map(agent => ({ agent })), { type: 'recorder' }, { type: 'settings' }], page: AGENTS.length, press: { record: press } }),
    recording: (seconds, marks, press, pop) => watch({ recording: { seconds, marks, pop }, press: { highlight: press } }),
    /** The job goes in, and later its answer comes to the inbox. */
    job: (sent, answered, t) => phone({ screen: 'home', t, agent: 'claude', typing: sent >= 1 && !answered, chat: [{ me: true, text: 'Check all 14 pages of the report and fix the charts.', shown: sent }] }),
    inbox: (open, first, second, t) => phone({
      screen: 'inbox', t, k: open, from: { screen: 'home', agent: 'claude', typing: true, chat: [{ me: true, text: 'Check all 14 pages of the report and fix the charts.' }] },
      days: [{ day: 'Today', mail: [{ agent: 'chatgpt', text: 'I found three. The 2019 is the best deal.', time: '9:41 PM', shown: second }, { agent: 'claude', text: 'The report is ready. I fixed the two broken charts.', time: '9:40 PM', shown: first }].filter(m => m.shown > .05) }, { day: 'Yesterday', mail: [{ agent: 'openclaw', text: 'Backups ran fine this week.', time: '6:12 PM', read: true }] }].filter(d => d.mail.length),
    }),
    /** `near` 0 to 1: the camera finds the code. */
    scan: near => phone({ screen: 'scanner', found: near > .95 ? 1 : 0, camera: (x, w, h) => { x.fillStyle = '#1B2532'; x.fillRect(0, 0, w, h); x.translate(w / 2 + (1 - near) * 70, h * .44 + (1 - near) * 60); x.rotate((1 - near) * .22); x.fillStyle = '#0B0F15'; x.fillRect(-w, -190, w * 2, 380); code(x, 0, 0, 120 + 40 * near); } }),
    connected: p => phone({ screen: 'connected', agent: 'claude', p }),
    terminal: (typed, cursor, codeShown) => {
      const x = ctx, w = x.canvas.width, h = x.canvas.height; x.fillStyle = '#10161F'; x.fillRect(0, 0, w, h);
      for (const [i, c] of ['#FF5F57', '#FEBC2E', '#28C840'].entries()) { x.fillStyle = c; x.beginPath(); x.arc(70 + i * 46, 66, 14, 0, 7); x.fill(); }
      x.font = `400 96px ${MONO}`; x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillStyle = YEL; x.fillText('$', 110, 220); x.fillStyle = WHT; x.fillText(typed, 220, 220);
      if (cursor) x.fillRect(228 + x.measureText(typed).width, 172, 50, 96);
      if (codeShown > 0) { x.save(); x.translate(w / 2, 640); x.scale(codeShown, codeShown); code(x, 0, 0, 500); x.restore(); }
    },
  };
};
