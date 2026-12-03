import { Spandraad } from './spandraad';
import { OR, PAR, maakWeefsel, threadLoad, trekRichting } from './opzet';
import { add, f3, mul, norm, sub, type V3 } from './weefsel';
const w = maakWeefsel('vast', 0);
for (const route of [false, true]) for (const [beta, kant] of [[0,'af'],[45, 'naar'],[90,'naar'],[90,'langs']] as [number, 'af'|'naar'|'langs'][]) {
  const d = new Spandraad(w, PAR, { rustA: 80 });
  d.route = route;
  const { u } = trekRichting(beta, kant);
  const iX = d.pad.length - 2;
  const X0 = w.rust(d.pad[iX]!.k);
  const start: V3 = add(X0, mul(u, 15));
  d.eindB = { soort: 'hand', pos: start };
  d.rust[d.aantalSpans - 1] = norm(sub(start, X0));
  const H = 1 / 120; const v = 20;
  const log: string[] = [];
  for (let k = 0; k <= 20; k++) {
    d.eindB = { soort: 'hand', pos: add(start, mul(u, v * H * k)) };
    const uit = d.stap(H);
    log.push(`${uit.newton}/${uit.rondes}${uit.geconvergeerd ? '' : '!'}`);
    if (k === 20) console.log(route, beta, kant, 'T', uit.spans.map((s) => f3(s.T)).join(' '), 'slip', uit.slip.map((s) => f3(s)).join(' '), 'dir', Array.from(d.richting).join(''));
  }
  console.log('  newton/rondes:', log.join(' '));
}
