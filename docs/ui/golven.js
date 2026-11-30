// Mockup helper (not product code): draws static, schematic waveforms into <svg data-wave="ecg|abp|cvp|pap|spo2|co2|vf|pace">.
// Shapes are illustrative only; they carry no clinical values.
(function () {
  const shapes = {
    ecg: (x) => { const p = x % 1; if (p < 0.08) return 0.12 * Math.sin(p / 0.08 * Math.PI); if (p > 0.16 && p < 0.18) return -0.15; if (p >= 0.18 && p < 0.21) return 1; if (p >= 0.21 && p < 0.24) return -0.3; if (p > 0.38 && p < 0.52) return 0.25 * Math.sin((p - 0.38) / 0.14 * Math.PI); return 0; },
    pace: (x) => { const p = x % 1; if (p > 0.1 && p < 0.105) return 1.2; if (p >= 0.12 && p < 0.3) return -0.6 * Math.sin((p - 0.12) / 0.18 * Math.PI); if (p > 0.4 && p < 0.6) return 0.3 * Math.sin((p - 0.4) / 0.2 * Math.PI); return 0; },
    vf: (x) => 0.45 * Math.sin(x * 19) + 0.3 * Math.sin(x * 31 + 1) + 0.15 * Math.sin(x * 7),
    abp: (x) => { const p = x % 1; if (p < 0.15) return Math.sin(p / 0.15 * Math.PI / 2); if (p < 0.3) return 1 - (p - 0.15) * 2.2; if (p < 0.34) return 0.67 + 0.08 * Math.sin((p - 0.3) / 0.04 * Math.PI); return 0.67 * Math.exp(-(p - 0.34) * 2.4); },
    pap: (x) => 0.8 * shapes.abp(x),
    cvp: (x) => { const p = x % 1; return 0.35 + 0.2 * Math.sin(p * Math.PI * 2) + 0.15 * Math.sin(p * Math.PI * 6); },
    spo2: (x) => { const p = x % 1; if (p < 0.2) return Math.sin(p / 0.2 * Math.PI / 2); return Math.exp(-(p - 0.2) * 2.5) * (1 + 0.1 * Math.sin((p - 0.2) * 20)); },
    co2: (x) => { const p = x % 1; if (p < 0.1) return p / 0.1; if (p < 0.55) return 1 + (p - 0.1) * 0.1; if (p < 0.6) return 1.05 - (p - 0.55) / 0.05 * 1.05; return 0; },
  };
  for (const svg of document.querySelectorAll('svg[data-wave]')) {
    const kind = svg.dataset.wave;
    const f = shapes[kind] ?? shapes.ecg;
    const beats = Number(svg.dataset.beats ?? (kind === 'co2' ? 2.5 : 6));
    const w = 600, h = 100, n = 900;
    let d = '';
    for (let i = 0; i <= n; i++) {
      const x = i / n;
      const y = f(x * beats);
      d += (i ? 'L' : 'M') + (x * w).toFixed(1) + ' ' + (h * 0.85 - y * h * 0.7).toFixed(1);
    }
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.innerHTML = `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
  }
})();
