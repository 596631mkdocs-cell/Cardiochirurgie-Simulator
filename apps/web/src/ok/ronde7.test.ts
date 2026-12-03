import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { padTableMarkdown } from './pad';
import { orParams } from './params';
import {
  distanceToCircle, indentFor, indentForce, needleTangent, padPredictions, PULL_ANGLES, PULL_SPEEDS, punctureThreshold, surfaceAngle,
  threadLoad, type OrParams, type OrSim, type Vec3,
} from './sim';
import { bite, FRAME, metricValues, move, P, ready } from './test-helpers';

/** Push the needle straight down with the tip held at angle θ, from 0,5 mm above the surface at z = −3,5 mm. */
function pushDown(theta: number, depth: number, p: OrParams = P) {
  const s = ready('T1', p);
  const phi = (theta * Math.PI) / 180;
  const c0: Vec3 = [0, 0.5 - p.needleRadius * Math.sin(phi), -3.5 - p.needleRadius * Math.cos(phi)];
  const log: { y: number; phase: string; needle: number; tent: number | null }[] = [];
  const n = 250;
  for (let i = 0; i <= n; i++) {
    s.update(FRAME, [c0[0], c0[1] - ((0.5 + depth) * i) / n, c0[2]], theta);
    log.push({ y: s.tip()[1], phase: s.phase, needle: s.force.needle, tent: s.deform.tent?.depth ?? null });
  }
  return { s, log };
}

describe('Ronde 7 H1: scherpe punt, indrukken vóór prikken', () => {
  it('de veer van het kussen en de prikgrens', () => {
    expect(indentForce(P, 0)).toBe(0);
    expect(indentForce(P, 1)).toBeCloseTo(P.indentK1 + P.indentK2, 10);
    for (const f of [0.1, 0.6, 2]) expect(indentForce(P, indentFor(P, f))).toBeCloseTo(f, 10);
    expect(punctureThreshold(P, 90)).toBeCloseTo(P.punctureForce, 10);
    expect(punctureThreshold(P, 30)).toBeCloseTo(2 * P.punctureForce, 10);
  });
  it('loodrecht: het kussen deukt in tot de prikkracht, daarna valt de kracht terug', () => {
    const { s, log } = pushDown(180, 1.5);
    const before = log.filter((x) => x.phase === 'indrukken');
    expect(before.length).toBeGreaterThan(10);
    for (const x of before) {
      expect(Math.abs(x.needle - indentForce(P, -x.y))).toBeLessThanOrEqual(0.01 * indentForce(P, -x.y)); // N5 L1
      expect(x.tent as number).toBeCloseTo(-x.y, 6);
    }
    const b = s.current;
    expect(b).not.toBeNull();
    if (!b) return;
    expect(b.punctureDepth as number).toBeCloseTo(indentFor(P, P.punctureForce), 1);
    expect(b.punctureForce as number).toBeCloseTo(P.punctureForce, 1);
    // The frame after the puncture: cutting plus friction, clearly below the peak.
    const after = log[log.findIndex((x) => x.phase === 'in') + 1];
    expect(after).toBeDefined();
    expect((after as (typeof log)[number]).needle).toBeLessThan(0.7 * (b.punctureForce as number));
    expect(s.holes.length).toBe(1);
    expect((s.holes[0]?.[0] as Vec3)[2]).toBeCloseTo(-3.5, 1);
  });
  it('schuiner vraagt meer kracht en dieper indrukken; onder de griphoek glijdt de punt weg', () => {
    const rows = [180, 210, 225, 240].map((theta) => {
      const { s } = pushDown(theta, 2.5);
      const angle = surfaceAngle(needleTangent(theta));
      const b = s.current;
      return { angle, force: b?.punctureForce ?? NaN, depth: b?.punctureDepth ?? NaN };
    });
    for (const r of rows) {
      expect(r.force).toBeCloseTo(punctureThreshold(P, r.angle), 1);
      expect(r.depth).toBeCloseTo(indentFor(P, punctureThreshold(P, r.angle)), 1);
    }
    for (let i = 1; i < rows.length; i++) {
      expect((rows[i] as (typeof rows)[number]).force).toBeGreaterThan((rows[i - 1] as (typeof rows)[number]).force);
      expect((rows[i] as (typeof rows)[number]).depth).toBeGreaterThan((rows[i - 1] as (typeof rows)[number]).depth);
    }
    // 15° to the surface: below the grip angle.
    const flat = pushDown(255, 2.5).s;
    expect(flat.holes.length).toBe(0);
    expect(flat.skids).toBeGreaterThan(0);
    expect(flat.events.some((e) => e.kind === 'glijdt')).toBe(true);
  });
  it('de reviewproef met een loodrechte punt: 0,18 mm indrukken blijft ver onder de prikgrens', () => {
    const s = ready();
    for (let k = 0; k < 3; k++) for (const y of [0.1, -0.18, 0.1]) s.update(FRAME, [k * 4, y, 0.5], 180);
    expect(indentForce(P, 0.18)).toBeLessThan(P.punctureForce / 3);
    expect(s.holes.length).toBe(0);
    expect(s.stitches.length).toBe(0);
  });
  it('op het zachte kussen glijdt een ondiepe, schuine hap weg in plaats van te prikken', () => {
    const s = ready();
    bite(s, [0, 2.6, 0], 215, 330);
    expect(s.holes.length).toBe(0);
    expect(s.skids).toBeGreaterThan(0);
  });
});

describe('Ronde 7 H2: de boog volgen', () => {
  it('draaien om het naaldcentrum: geen zijwaartse belasting; twee pieken, met het oppervlak eerst opgetild bij het uitsteken', () => {
    const s = ready();
    const trace: { phase: string; kind: string; needle: number; tent: number | null }[] = [];
    for (let i = 0; i <= 400; i++) {
      s.update(FRAME, [0, 1, 0], 190 + (170 * i) / 400);
      trace.push({ phase: s.phase, kind: s.force.kind, needle: s.force.needle, tent: s.deform.tent?.depth ?? null });
    }
    expect(s.peakForce).toBeLessThan(0.05);
    expect(s.tears).toBe(0);
    // The puncture frame still carries the indentation peak; the frame after it shows the drop.
    const entryPeak = Math.max(...trace.filter((x) => x.kind === 'indrukken').map((x) => x.needle));
    const firstIn = trace[trace.findIndex((x) => x.phase === 'in') + 1];
    const lifted = trace.filter((x) => x.phase === 'uittenten');
    expect(lifted.length).toBeGreaterThan(5);
    expect(lifted.every((x) => (x.tent as number) < 0)).toBe(true);
    const exitPeak = Math.max(...lifted.map((x) => x.needle));
    expect((firstIn as (typeof trace)[number]).needle).toBeLessThan(entryPeak);
    expect(exitPeak).toBeGreaterThan((firstIn as (typeof trace)[number]).needle);
    expect(s.phase).toBe('uitdraaien');
    expect(s.current?.exitForce as number).toBeGreaterThan(0.3);
  });
  it('schuiven in het weefsel: zijwaartse kracht = stijfheid × afwijking; boven de scheurgrens scheurt het gat naar de naald toe', () => {
    const s = ready();
    bite(s, [0, 1, 0], 190, 250);
    const e0 = [...(s.current as NonNullable<OrSim['current']>).entry] as Vec3;
    let tornAt = -1;
    for (let i = 1; i <= 200 && tornAt < 0; i++) {
      const c: Vec3 = [0, 1, (4 * i) / 200];
      s.update(FRAME, c, 250);
      if (s.tears > 0) tornAt = i;
      else expect(Math.abs(s.force.tissue - P.lateralK * distanceToCircle(e0, c, P.needleRadius))).toBeLessThanOrEqual(Math.max(1e-6, 0.01 * P.lateralK * distanceToCircle(e0, c, P.needleRadius))); // N5 L3
    }
    expect(tornAt).toBeGreaterThan(0);
    const cTear: Vec3 = [0, 1, (4 * tornAt) / 200];
    expect(P.lateralK * distanceToCircle(e0, cTear, P.needleRadius)).toBeGreaterThan(0.99 * P.tearForce); // N5 L4
    const cPrev: Vec3 = [0, 1, (4 * (tornAt - 1)) / 200]; // N5 L5
    const onArc = (f: number) => distanceToCircle((s.current as NonNullable<OrSim['current']>).entry, [0, 1, cPrev[2] + (cTear[2] - cPrev[2]) * f], P.needleRadius); // N5 L5
    let lo = 0; let hi = 1; for (let i = 0; i < 200; i++) { const a = lo + (hi - lo) / 3; const b = hi - (hi - lo) / 3; if (onArc(a) <= onArc(b)) hi = b; else lo = a; } // N5 L5
    expect(onArc((lo + hi) / 2)).toBeLessThan(1e-6); // N5 L5
    expect(distanceToCircle((s.current as NonNullable<OrSim['current']>).entry, cTear, P.needleRadius)).toBeLessThanOrEqual(0.02); // N5 L5
    expect(s.tearMarks.length).toBe(1);
  });
});

describe('Ronde 7 H2: eigen controle (gaten, spleten, achterwand)', () => {
  it('een gescheurd gat is een spleet: heen en weer binnen de spleet scheurt niet opnieuw', () => {
    const s = ready();
    bite(s, [0, 1, 0], 190, 270);
    for (let n = 0; n <= 360; n++) s.update(FRAME, [3 * Math.sin((2 * Math.PI * n) / 120), 1, 0], 270);
    // One tear each way (beyond 2,3 mm), then the slit is open.
    expect(s.tears).toBe(2);
    expect((s.holes[0] as Vec3[]).length).toBe(3);
  });
  it('ook bij een grote sprong (lage beeldsnelheid) ligt het gat op de naaldboog', () => {
    const s = ready();
    s.update(0.25, [0, 1, 0], 180);
    s.update(0.25, [0, 1, 0], 215);
    expect(s.phase).toBe('in');
    const e = (s.current as NonNullable<OrSim['current']>).entry;
    expect(distanceToCircle(e, [0, 1, 0], P.needleRadius)).toBeLessThan(1e-9);
    bite(s, [0, 1, 0], 215, 300);
    expect(s.peakForce).toBeLessThan(0.01);
  });
  it('door de onderkant van het kussen: te diep, één fout per passage', () => {
    const s = ready();
    // Centre 1 mm below the surface: the tip goes 5 mm deep in a 4 mm pad.
    bite(s, [0, -1, 0], 170, 400);
    expect(s.errors.te_diep).toBe(1);
    expect(metricValues(s).fouten as number).toBeGreaterThanOrEqual(1);
  });
});

describe('Ronde 7 H3: terugtrekken', () => {
  it('terug door het insteekgat: geen prik, geen zijwaartse belasting, geen scheur; het gat blijft', () => {
    const s = ready();
    bite(s, [0, 1, 0], 190, 250);
    expect(s.phase).toBe('in');
    const forces: number[] = [];
    const phases = new Set<string>();
    for (let i = 1; i <= 200; i++) {
      s.update(FRAME, [0, 1, 0], 250 - (60 * i) / 200);
      forces.push(s.force.needle);
      phases.add(s.phase);
    }
    expect(phases.has('indrukken')).toBe(false);
    expect(s.retractions).toBe(1);
    expect(s.holes.length).toBe(1);
    expect(s.tears).toBe(0);
    expect(s.peakForce).toBeLessThan(0.05);
    // Backwards nothing is cut at the tip: only friction along the needle in the tissue.
    expect(Math.max(...forces)).toBeLessThan(P.cuttingForce);
    expect(s.stitches.length).toBe(0);
  });
  it('opnieuw insteken in hetzelfde gat vraagt geen prik', () => {
    const s = ready();
    bite(s, [0, 1, 0], 190, 250);
    bite(s, [0, 1, 0], 250, 190);
    const phases = new Set<string>();
    for (let i = 0; i <= 200; i++) {
      s.update(FRAME, [0, 1, 0], 190 + (170 * i) / 200);
      phases.add(s.phase);
    }
    expect(phases.has('indrukken')).toBe(false);
    expect(s.holes.length).toBe(2);
    expect(s.current?.passes).toBe(2);
    expect(s.pullThrough()).toBe(true);
    expect(s.stitches.length).toBe(1);
  });
});

describe('Ronde 7 H4: draad en draadspanning', () => {
  it('belasting van de wondrand: nul langs het kanaal, groter bij een scherpere hoek en bij sneller trekken', () => {
    expect(threadLoad(P, 0, PULL_SPEEDS.slow).bridge).toBeCloseTo(0, 10);
    const rad = (d: number) => (d * Math.PI) / 180;
    const slow = PULL_ANGLES.map((b) => threadLoad(P, rad(b), PULL_SPEEDS.slow).bridge);
    const fast = PULL_ANGLES.map((b) => threadLoad(P, rad(b), PULL_SPEEDS.fast).bridge);
    for (let i = 1; i < slow.length; i++) {
      expect(slow[i] as number).toBeGreaterThan(slow[i - 1] as number);
      expect(fast[i] as number).toBeGreaterThan(fast[i - 1] as number);
    }
    slow.forEach((x, i) => expect(fast[i] as number).toBeGreaterThanOrEqual(x));
    // Straight back: the tissue carries the tension on both sides of the hole edge (capstan).
    const d = P.threadDrag + P.threadRate * PULL_SPEEDS.slow;
    expect(threadLoad(P, Math.PI, PULL_SPEEDS.slow).bridge).toBeCloseTo(d * (1 + Math.exp(P.holeFriction * Math.PI)), 10);
  });
  const outOfTissue = () => {
    const s = ready();
    bite(s, [0, 1, 0], 190, 360);
    bite(s, [0, 1, 0], 360, 490);
    return s;
  };
  it('naald langs de boog eruit gedraaid: de draad loopt door het kanaal; doortrekken langs het kanaal belast de wondrand niet', () => {
    const s = outOfTissue();
    expect(s.phase).toBe('doorhalen');
    expect(s.peakForce).toBeLessThan(0.05);
    expect(s.threadPath().length).toBeGreaterThan(4);
    const t = s.threadTrack as Vec3;
    const c0: Vec3 = [...s.c];
    move(s, c0, [c0[0] + 25 * t[0], c0[1] + 25 * t[1], c0[2] + 25 * t[2]], s.theta, 25);
    expect(s.stitches.length).toBe(1);
    expect(s.cutThroughs).toBe(0);
    expect(s.peakForce).toBeLessThan(P.blanchForce / 2);
  });
  it('rustig schuin over de wond trekken: de wondrand wordt belast en verbleekt, maar houdt', () => {
    const s = outOfTissue();
    const c0: Vec3 = [...s.c];
    move(s, c0, [c0[0], c0[1], c0[2] - 30], s.theta, 30);
    expect(s.cutThroughs).toBe(0);
    expect(s.stitches.length).toBe(1);
    expect(s.peakForce).toBeGreaterThan(P.blanchForce);
    expect(s.peakForce).toBeLessThan(P.cutThroughForce);
  });
  it('snel schuin over de wond trekken: de draad snijdt door de wondrand en de steek gaat verloren', () => {
    const s = outOfTissue();
    const c0: Vec3 = [...s.c];
    move(s, c0, [c0[0], c0[1], c0[2] - 30], s.theta, 250);
    expect(s.cutThroughs).toBeGreaterThan(0);
    expect(s.errors.doorgesneden).toBe(1);
    expect(s.stitches.length).toBe(0);
    expect(s.current).toBeNull();
    expect(metricValues(s).fouten as number).toBeGreaterThan(0);
  });
  it('snel van de wond af trekken: het uitsteekgat scheurt uit, de steek blijft', () => {
    const s = outOfTissue();
    const exit0 = [...((s.current as NonNullable<OrSim['current']>).exit as Vec3)];
    const c0: Vec3 = [...s.c];
    move(s, c0, [c0[0], c0[1], c0[2] + 30], s.theta, 400);
    expect(s.cutThroughs).toBe(1);
    expect(s.stitches.length).toBe(1);
    expect(((s.stitches[0] as NonNullable<OrSim['current']>).exit as Vec3)[2]).toBeGreaterThan((exit0[2] as number) + 0.5 * P.cutStep);
  });
  it('spatie is ideaal doortrekken: langs het kanaal, zonder belasting', () => {
    const s = ready();
    bite(s, [0, 1, 0], 190, 360);
    expect(s.pullThrough()).toBe(true);
    expect(s.peakForce).toBeLessThan(0.05);
  });
});

describe('Ronde 7 H7: vergelijken met een fysiek oefenkussen', () => {
  it('de voorspelling komt uit dezelfde formules als de simulatie, en klopt met wat de simulatie doet', () => {
    const pr = padPredictions(P);
    for (const row of pr.entry) {
      if (row.angle < P.skidAngle) {
        expect(row.force).toBeNull();
        continue;
      }
      expect(row.force as number).toBeCloseTo(punctureThreshold(P, row.angle), 10);
      expect(row.indent as number).toBeCloseTo(indentFor(P, row.force as number), 10);
      // The simulator, pushing straight down with the tip at that angle, punctures at that force and depth.
      const theta = 180 + (90 - row.angle);
      const b = pushDown(theta, 3).s.current;
      expect(b?.punctureForce as number).toBeCloseTo(row.force as number, 1);
      expect(b?.punctureDepth as number).toBeCloseTo(row.indent as number, 1);
    }
    expect(pr.tearOffset).toBeCloseTo(P.tearForce / P.lateralK, 10);
    for (const row of pr.thread) {
      expect(row.slow).toBeCloseTo(threadLoad(P, (row.beta * Math.PI) / 180, PULL_SPEEDS.slow).bridge, 10);
      expect(row.fast).toBeCloseTo(threadLoad(P, (row.beta * Math.PI) / 180, PULL_SPEEDS.fast).bridge, 10);
    }
  });
  it('de tabel in het protocol hoort bij de huidige registerwaarden', () => {
    const doc = readFileSync(new URL('../../../../docs/kalibratie/R7-oefenkussen.md', import.meta.url), 'utf8');
    for (const line of padTableMarkdown(padPredictions(orParams()))) expect(doc).toContain(line);
  });
});

describe('Ronde 7: met de registerwaarden zelf', () => {
  const p = { ...orParams(), noiseFloorS: 1, t1Stitches: 1 };
  const deg = (r: number) => (r * 180) / Math.PI;
  it('de leerboeksteek werkt met de standaardnaald en het standaardkussen: insteek, uitsteek, eruit draaien, doortrekken', () => {
    const s = ready('T1', p);
    const cy = 0.25 * p.needleRadius;
    const a = deg(Math.asin(cy / p.needleRadius));
    bite(s, [0, cy, 0], 180 + a - 5, 360 - a + 15);
    expect(s.phase).toBe('uitdraaien');
    expect(s.tears).toBe(0);
    bite(s, [0, cy, 0], 360 - a + 15, 360 - a + p.needleArc + 10);
    expect(s.phase).toBe('doorhalen');
    const t = s.threadTrack as Vec3;
    const c0: Vec3 = [...s.c];
    const L = p.pullLength + 5;
    move(s, c0, [c0[0] + L * t[0], c0[1] + L * t[1], c0[2] + L * t[2]], s.theta, 25);
    expect(s.stitches.length).toBe(1);
    expect(metricValues(s).fouten).toBe(0);
  });
  it('de reviewproef geeft ook met de registerwaarden geen gat en geen steek', () => {
    const s = ready('T1', p);
    for (let k = 0; k < 3; k++) for (const y of [4.1, 3.82, 4.1]) s.update(FRAME, [k * 4, y - 4 + p.needleRadius, 6], 270);
    expect(s.holes.length).toBe(0);
    expect(s.stitches.length).toBe(0);
  });
});
