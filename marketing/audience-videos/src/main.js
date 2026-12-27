import { makeStage } from './stage.js';
import { makeDevices } from './devices.js';
import wear from './films/wear.js';
import coders from './films/coders.js';
import many from './films/many.js';
import hands from './films/hands.js';
import selfhost from './films/selfhost.js';
import walk from './films/walk.js';
import shop from './films/shop.js';
import quiz from './films/quiz.js';
import meet from './films/meet.js';

const FILMS = { wear, coders, many, hands, selfhost, walk, shop, quiz, meet };
const picture = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });

let S, D, film;
window.video = {
  films: () => Object.values(FILMS).map(({ id, slug, dur, end, sounds, voices = [] }) => ({ id, slug, dur, end, sounds, voices })),
  async init({ id, shape, logos }) {
    film = FILMS[id];
    await Promise.all([500, 600, 700, 800].map(w => document.fonts.load(`${w} 90px "Inter Display"`)));
    S = makeStage(shape, await picture('icon.png')); document.body.append(S.canvas);
    D = await makeDevices(S, { logos, look: film.look });
    await film.load?.();
  },
  /** One picture: what is behind the devices, the devices, what is in front of them, the closing card. */
  frame(t) {
    S.g.globalAlpha = 1;
    if (t < film.end + .15) {
      D.hide();
      const front = film.draw(t, S, D);
      D.render(); S.g.drawImage(D.canvas, 0, 0, S.W, S.H);
      front?.();
    }
    S.close(t, film.end, film.line, film.note);
    return S.canvas;
  },
};
