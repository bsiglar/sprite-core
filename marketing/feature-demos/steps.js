// What people do again and again in the demos: turn the dial, talk, tap. Times are seconds.
import { clamp, easeInOut, part } from './stage.js';

export const CLICK = 0.6; // how far the dial turns for one page, in radians

/** Turning the dial: [[second, page], …]. The dial leads, the page follows with the app's 0.3 s slide. */
export function dialed(turns, t) {
  let page = turns[0][1], dial = 0, was = turns[0][1];
  for (const [at, to] of turns.slice(1)) {
    dial += (to - was) * CLICK * easeInOut(part(t, at - 0.12, 0.34));
    page += (to - was) * easeInOut(part(t, at, 0.3));
    was = to;
  }
  return { page, dial };
}

/** The finger for those turns: it pushes the dial for each page, lifts, and goes back for the next push. */
export function strokes(turns, on) {
  let base = 0;
  return turns.slice(1).map(([at, to], i) => {
    const by = (to - turns[i][1]) * CLICK, m = { t: at - 0.12, until: at + 0.22, turn: true, base, by, on };
    base += by;
    return m;
  });
}

/** Only whole words appear while someone speaks. */
const heard = (words, k) => { const n = Math.round(words.length * clamp(k)); return n >= words.length ? n : Math.max(0, words.lastIndexOf(' ', n)); };

/** One question and answer on the agent's page. down, up, answer = when the finger lands, when it lets go, when the answer shows. */
export function talking(t, { agent, down, up, answer, said, reply, words = down + 0.75, more }) {
  const level = 0.42 + 0.3 * Math.sin(t * 11) * Math.sin(t * 4.3), page = { agent };
  if (t < down + 0.18) return page;
  if (t < words) return { ...page, listening: true, level: level * part(t, down + 0.18, 0.2) };
  if (t < up + 0.25) return { ...page, stage: 'you', from: 'logo', k: part(t, words, 0.35), listening: true, level, released: t > up, said, saidShown: heard(said, part(t, words, up - words - 0.3)) };
  if (t < answer) return { ...page, stage: 'you', said };
  return { ...page, stage: 'reply', from: 'you', k: part(t, answer, 0.35), said, reply, more };
}
/** The sounds of that. */
export const talkSounds = ({ down, up, answer }) => [[down, 'press'], [up, 'release'], [answer, 'answer']];
export const ticks = (turns) => turns.slice(1).map(([t]) => [t, 'tick']);
/** 0 to 1 and it stays: something that appears at [at]. */
export const appear = (t, at, len = 0.3) => easeInOut(part(t, at, len));
