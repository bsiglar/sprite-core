// Runs in the browser that render.js opens.
import { FilmStage, Player } from './film.js';
import films from './films/index.js';

window.openFilm = async ({ id, seconds, ...size }) => {
  const stage = new FilmStage(size);
  await stage.open();
  const p = new Player(films[id], stage, seconds);
  window.drawAt = (i, t) => p.draw(i, t);
  window.drawCover = () => {
    const { scene, at, big, small, top = false } = films[id].cover, i = p.scenes.findIndex((s) => s.id === scene), s = p.scenes[i];
    const k = s.lines[at[0]].at + at[1], keep = { words: s.words, chapter: s.chapter, tag: s.tag, top: s.top };
    Object.assign(s, { words: [[k - 2, k + 9, big, small]], chapter: null, tag: null, top });
    p.one(i, k);
    Object.assign(s, keep);
    return stage.picture.toDataURL('image/jpeg', 0.95);
  };
  return p.scenes.map(({ id: n, chapter, lines, duration, sounds, ends }) => ({ id: n, chapter, lines, duration, sounds, ends }));
};
