import { canvas } from './lib.js';

/** The OpenComs icon, from the paths in the apps' ic_launcher_foreground.xml. */
export function makeIcon(size = 900) {
  const c = canvas(size, size), g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, size);
  q.addColorStop(0, '#2B303B'); q.addColorStop(1, '#1A1E26');
  g.fillStyle = q; g.fillRect(0, 0, size, size);
  g.scale(size / 72, size / 72); g.translate(-18, -18);
  g.fillStyle = g.strokeStyle = '#FFCA25'; g.lineWidth = 2.5; g.lineJoin = 'round';
  g.fill(new Path2D('M40,29.25a4.25,4.25 0,0 1,8.5 0v18h-8.5z'));
  g.fill(new Path2D('M60,38a3,3 0,0 1,3 -3h2a3,3 0,0 1,3 3v8h-8z'));
  const tail = new Path2D('M42,70v13l14,-12z');
  g.fill(tail); g.stroke(tail);
  g.fill(new Path2D('M44,41h20a11,11 0,0 1,11 11v10a11,11 0,0 1,-11 11h-20a11,11 0,0 1,-11 -11v-10a11,11 0,0 1,11 -11z M40.2,57a3.3,3.3 0,1 0,6.6 0a3.3,3.3 0,1 0,-6.6 0z M50.7,57a3.3,3.3 0,1 0,6.6 0a3.3,3.3 0,1 0,-6.6 0z M61.2,57a3.3,3.3 0,1 0,6.6 0a3.3,3.3 0,1 0,-6.6 0z'), 'evenodd');
  return c;
}
