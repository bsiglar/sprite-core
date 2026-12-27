import { makeStage } from './stage.js';
import { makeDevices } from './devices.js';
import dial from './films/dial.js';
import talk, { todo } from './films/talk.js';
import allow from './films/allow.js';
import inbox from './films/inbox.js';
import record from './films/record.js';
import setup from './films/setup.js';
import spin from './films/spin.js';
import { REELS } from './reels.js';

const FILMS = { dial, talk, todo, allow, inbox, record, setup, spin, ...Object.fromEntries(REELS.map(r => [r.id, r])) };
const picture = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });

let S, D, film;
window.video = {
  films: () => Object.values(FILMS).map(({ id, dur, end, loop, reel, sounds }) => ({ id, dur, end, loop, reel, sounds })),
  async init({ id, format, logos }) {
    film = FILMS[id];
    await Promise.all([500, 600, 700, 800].map(w => document.fonts.load(`${w} 90px "Inter Display"`)));
    S = makeStage(format, await picture('icon.png')); document.body.append(S.canvas);
    D = await makeDevices(S, { logos });
  },
  frame(t) {
    D.hide(); S.g.globalAlpha = 1;
    const front = film.draw(t, S, D);
    if (!film.end || t < film.end + .15) { D.render(); S.g.drawImage(D.canvas, 0, 0, S.W, S.H); front(); }
    if (film.end) S.end(t, film.end, film.note);
    return S.canvas;
  },
};
