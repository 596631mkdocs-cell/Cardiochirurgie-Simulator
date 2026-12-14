/**
 * Ronde 11.3, meting (geen productcode): de steken van de proeven, elk als een beweging door de echte OK-fysica.
 */
import type { NeedleId } from '../../../apps/web/src/ok/needles';
import type { OrOptions, Vec3 } from '../../../apps/web/src/ok/sim';
import { breng, draai, FRAME, hap, maak, schuif, type Opzet } from './opzet';

/** How far past the entry the needle is turned before the learner does something else (degrees). */
const IN = 25;

/** The textbook stitch: turned about its own centre, the thread pulled through by the simulation. */
export function goed(id: NeedleId = 'pp5_h13_rond', opts: Partial<OrOptions> = {}): Opzet {
  const o = maak(id, opts);
  const b = hap(o);
  breng(o, b);
  draai(o, b.c, b.from, b.to);
  o.sim.pullThrough();
  return o;
}

/**
 * With the tip in the tissue the centre moves `d` (mm) off its place, then the stitch is finished: about the shifted
 * centre ('blijft'), or after going back to the own centre ('terug', `keer` times there and back).
 */
export function uitDeBoog(d: Vec3, mode: 'blijft' | 'terug', keer = 1, id: NeedleId = 'pp5_h13_rond', opts: Partial<OrOptions> = {}): Opzet {
  const o = maak(id, opts);
  const b = hap(o);
  breng(o, b);
  const th = b.phiE + IN;
  draai(o, b.c, b.from, th);
  const off: Vec3 = [b.c[0] + d[0], b.c[1] + d[1], b.c[2] + d[2]];
  for (let k = 0; k < keer; k++) {
    schuif(o, b.c, off, th);
    if (mode === 'terug') schuif(o, off, b.c, th);
  }
  draai(o, mode === 'terug' ? b.c : off, th, b.to);
  o.sim.pullThrough();
  return o;
}

/** The needle is turned in, turned back out through its entry hole, and the stitch is then set `dx` mm further on. */
export function teruggetrokken(dx = 1.5, id: NeedleId = 'pp5_h13_rond'): Opzet {
  const o = maak(id);
  const b = hap(o);
  breng(o, b);
  draai(o, b.c, b.from, b.phiE + IN);
  draai(o, b.c, b.phiE + IN, b.from);
  const c: Vec3 = [b.c[0] + dx, b.c[1], b.c[2]];
  schuif(o, b.c, [b.c[0], b.c[1] + 2, b.c[2]], b.from);
  schuif(o, [b.c[0], b.c[1] + 2, b.c[2]], [c[0], c[1] + 2, c[2]], b.from);
  schuif(o, [c[0], c[1] + 2, c[2]], c, b.from);
  draai(o, c, b.from, b.to);
  o.sim.pullThrough();
  return o;
}

/**
 * The stitch is turned out and the learner pulls the thread through by hand: the needle moves away from the exit hole in
 * direction `dir` at `speed` mm/s until the simulation ties the knot.
 */
export function draadTrekken(dir: Vec3, speed: number, id: NeedleId = 'pp5_h13_rond'): Opzet {
  const o = maak(id);
  const b = hap(o);
  breng(o, b);
  draai(o, b.c, b.from, b.to);
  const n = Math.hypot(dir[0], dir[1], dir[2]);
  const u: Vec3 = [dir[0] / n, dir[1] / n, dir[2] / n];
  let c: Vec3 = [...b.c];
  for (let i = 0; i < 4000 && o.sim.phase === 'doorhalen'; i++) {
    c = [c[0] + u[0] * speed * FRAME, c[1] + u[1] * speed * FRAME, c[2] + u[2] * speed * FRAME];
    o.sim.update(FRAME, c, b.to);
  }
  return o;
}

/**
 * A restless hand: the textbook stitch without a needle holder, the centre swaying `amp` mm along the wound at `hz`
 * while the needle turns (1° per frame).
 */
export function onrust(amp: number, hz = 3, id: NeedleId = 'pp5_h13_rond', dir: Vec3 = [1, 0, 0]): Opzet {
  const o = maak(id, { holder: undefined });
  const b = hap(o);
  breng(o, b);
  let t = 0;
  for (let th = b.from; th <= b.to; th += 1) {
    t += FRAME;
    const s = amp * Math.sin(2 * Math.PI * hz * t);
    o.sim.update(FRAME, [b.c[0] + dir[0] * s, b.c[1] + dir[1] * s, b.c[2] + dir[2] * s], th);
  }
  o.sim.pullThrough();
  return o;
}
