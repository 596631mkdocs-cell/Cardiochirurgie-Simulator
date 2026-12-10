// Round 17.3a (measurement, no product code): the twelve leads on ECG paper as an SVG.
// Standard layout: three rows of four leads of 2.5 s each (I aVR V1 V4 / II aVL V2 V5 / III aVF V3 V6), then a
// rhythm strip of lead II over the full 10 s. 25 mm/s, 10 mm/mV; one SVG unit is one millimetre.
import type { Ecg12, Lead } from './model';

const MM_PER_S = 25;
const MM_PER_MV = 10;
const MARGIN = 5;
const CAL_MM = 10;
const ROW_MM = 32;
const HEADER_MM = 16;
const FOOTER_MM = 8;
const GRID: Lead[][] = [['I', 'aVR', 'V1', 'V4'], ['II', 'aVL', 'V2', 'V5'], ['III', 'aVF', 'V3', 'V6']];

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function ecgSvg(ecg: Ecg12, title: string, subtitle: string): string {
  const n = ecg.leads.I.length;
  const seconds = n / ecg.fs;
  const paperW = CAL_MM + seconds * MM_PER_S;
  const w = 2 * MARGIN + paperW;
  const rows = GRID.length + 1;
  const paperH = rows * ROW_MM;
  const h = HEADER_MM + paperH + FOOTER_MM;
  const x0 = MARGIN + CAL_MM;
  const y0 = HEADER_MM;
  const out: string[] = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 4}" height="${h * 4}" font-family="sans-serif">`);
  out.push(`<rect width="${w}" height="${h}" fill="#fff"/>`);
  out.push(`<rect x="${MARGIN}" y="${y0}" width="${paperW}" height="${paperH}" fill="#fffafa"/>`);
  const lines = (step: number) => {
    const d: string[] = [];
    for (let x = 0; x <= paperW + 1e-6; x += step) d.push(`M${(MARGIN + x).toFixed(1)} ${y0}v${paperH}`);
    for (let y = 0; y <= paperH + 1e-6; y += step) d.push(`M${MARGIN} ${(y0 + y).toFixed(1)}h${paperW}`);
    return d.join('');
  };
  out.push(`<path d="${lines(1)}" stroke="#f3c6c6" stroke-width="0.08" fill="none"/>`);
  out.push(`<path d="${lines(5)}" stroke="#e79a9a" stroke-width="0.16" fill="none"/>`);
  out.push(`<clipPath id="paper"><rect x="${MARGIN}" y="${y0}" width="${paperW}" height="${paperH}"/></clipPath>`);
  out.push('<g clip-path="url(#paper)" stroke="#111" stroke-width="0.25" fill="none" stroke-linejoin="round">');
  const trace = (lead: Lead, row: number, from: number, to: number) => {
    const base = y0 + (row + 0.5) * ROW_MM;
    const pts: string[] = [];
    for (let i = from; i < to; i++) pts.push(`${(x0 + (i / ecg.fs) * MM_PER_S).toFixed(2)} ${(base - (ecg.leads[lead][i] as number) * MM_PER_MV).toFixed(2)}`);
    out.push(`<path d="M${pts.join('L')}"/>`);
  };
  for (let r = 0; r < rows; r++) {
    const base = y0 + (r + 0.5) * ROW_MM;
    // Calibration pulse: 1 mV, 5 mm wide.
    out.push(`<path d="M${MARGIN} ${base}h2.5v${-MM_PER_MV}h5v${MM_PER_MV}h2.5"/>`);
  }
  const quarter = Math.floor(n / 4);
  GRID.forEach((leads, r) => leads.forEach((l, c) => trace(l, r, c * quarter, (c + 1) * quarter)));
  trace('II', GRID.length, 0, n);
  out.push('</g>');
  const label = (t: string, x: number, y: number) => out.push(`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="3" fill="#111">${esc(t)}</text>`);
  GRID.forEach((leads, r) => leads.forEach((l, c) => {
    label(l, x0 + (c * quarter * MM_PER_S) / ecg.fs + 1, y0 + r * ROW_MM + 4);
    if (c > 0) out.push(`<path d="M${(x0 + (c * quarter * MM_PER_S) / ecg.fs).toFixed(2)} ${y0 + r * ROW_MM + 6}v6" stroke="#111" stroke-width="0.2"/>`);
  }));
  label('II (ritmestrook)', x0 + 1, y0 + GRID.length * ROW_MM + 4);
  out.push(`<text x="${MARGIN}" y="6" font-size="4" font-weight="bold" fill="#111">${esc(title)}</text>`);
  out.push(`<text x="${MARGIN}" y="11.5" font-size="3" fill="#333">${esc(subtitle)}</text>`);
  out.push(`<text x="${w - MARGIN}" y="6" font-size="3.2" fill="#a00" text-anchor="end">Trainingssimulatie, geen klinisch hulpmiddel (prototype 17.3a)</text>`);
  out.push(`<text x="${MARGIN}" y="${h - 2.5}" font-size="2.8" fill="#333">25 mm/s · 10 mm/mV · 500 Hz · Niet gemodelleerd: QT-tijd, elektrolyten, voltages (hypertrofie), regionale ischemie. Alle vormwaarden zijn placeholders.</text>`);
  out.push('</svg>');
  return out.join('\n');
}
