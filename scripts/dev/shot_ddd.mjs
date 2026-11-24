// Ronde 4, eigen controle: de ECG-curve bij DDD die de boezems volgt, na een volledige sweep.
import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.goto('file:///home/claude/dienstsimulator/dist/dienstsimulator.html#/ic/K6');
await p.waitForTimeout(400);
await p.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
await p.evaluate(() => { window.dsim.runner().act({ type: 'pacing_set', mode: 'DDD', rate: 100 }); window.dsim.fastForward(120); });
await p.waitForTimeout(12000);
const box = await p.locator('.mrow').first().boundingBox();
await p.screenshot({ path: '/tmp/ddd_full.png', clip: { x: box.x, y: box.y, width: box.width * 0.62, height: box.height } });
const st = await p.evaluate(() => { const r = window.dsim.runner(); return { hr: r.patient.out.hr, atrial: r.patient.out.atrialRate, paced: r.patient.out.paced, pa: r.patient.out.pacedAtria, alarms: r.activeAlarms().map((a) => a.label) }; });
console.log(JSON.stringify(st));
await b.close();
