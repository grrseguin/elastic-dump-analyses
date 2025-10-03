#!/usr/bin/env node
/**
 * Aggregate persisted availability results and generate a pie chart HTML report.
 *
 * Usage:
 *   node cli/aggregate_results.js --in-file cli/output/yanport-study-is-forecasting-exist.ndjson --out-file cli/output/report.html
 */

const fs = require('fs');
const path = require('path');

function parseArgs(argv) {
  const args = { inFile: 'cli/output/yanport-study-is-forecasting-exist.ndjson', outFile: 'cli/output/report.html' };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--in-file' || a === '-i') args.inFile = argv[++i];
    else if (a === '--out-file' || a === '-o') args.outFile = argv[++i];
    else if (a === '--help' || a === '-h') {
      console.log('Usage: node cli/aggregate_results.js --in-file <results.ndjson> --out-file <report.html>');
      process.exit(0);
    }
  }
  return args;
}

function ensureDirFor(filePath) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function median(arr) {
  if (!arr.length) return null;
  const a = arr.slice().sort((x, y) => x - y);
  const mid = Math.floor(a.length / 2);
  return a.length % 2 === 0 ? (a[mid - 1] + a[mid]) / 2 : a[mid];
}

function readCounts(ndjsonPath) {
  let ok = 0, ko = 0, total = 0;
  let priceMins = [], priceMaxs = [], priceMedians = [];
  let forecastMins = [], forecastMaxs = [], forecastMedians = [];
  if (!fs.existsSync(ndjsonPath)) return { ok, ko, total, priceStats: null, forecastStats: null };
  const lines = fs.readFileSync(ndjsonPath, 'utf-8').split(/\r?\n/);
  for (const line of lines) {
    const t = line.trim();
    if (!t) continue;
    try {
      const obj = JSON.parse(t);
      if (obj && typeof obj.hasForecasting === 'boolean') {
        const flag = obj.hasForecasting;
        total += 1;
        if (flag) ok += 1; else ko += 1;
      }
      if (obj && obj.priceReliability) {
        const { min, max, median: med } = obj.priceReliability;
        if (isFinite(min)) priceMins.push(min);
        if (isFinite(max)) priceMaxs.push(max);
        if (isFinite(med)) priceMedians.push(med);
      }
      if (obj && obj.forecastReliability) {
        const { min, max, median: med } = obj.forecastReliability;
        if (isFinite(min)) forecastMins.push(min);
        if (isFinite(max)) forecastMaxs.push(max);
        if (isFinite(med)) forecastMedians.push(med);
      }
    } catch (_) {}
  }
  const priceStats = (priceMins.length + priceMaxs.length + priceMedians.length) ? {
    min: priceMins.length ? priceMins.reduce((min, current) => (current < min ? current : min), Infinity) : null,
    max: priceMaxs.length ? priceMaxs.reduce((max, current) => (current > max ? current : max), Infinity) : null,
    median: priceMedians.length ? median(priceMedians) : null,
  } : null;
  const forecastStats = (forecastMins.length + forecastMaxs.length + forecastMedians.length) ? {
    min: forecastMins.length ? forecastMins.reduce((min, current) => (current < min ? current : min), Infinity) : null,
    max: forecastMaxs.length ? forecastMaxs.reduce((max, current) => (current > max ? current : max), Infinity) : null,
    median: forecastMedians.length ? median(forecastMedians) : null,
  } : null;
  return { ok, ko, total, priceStats, forecastStats };
}

function makeHtml({ ok, ko, total, priceStats, forecastStats }) {
  const pctOk = total ? ((ok / total) * 100).toFixed(1) : '0.0';
  const pctKo = total ? ((ko / total) * 100).toFixed(1) : '0.0';
  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Répartition des études avec/sans forecasting</title>
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"></script>
  <style>
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; margin: 2rem; }
    .wrap { max-width: 900px; margin: 0 auto; }
    .numbers { margin-top: 1rem; color: #333; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1rem; margin-top: 1.5rem; }
    .card { border: 1px solid #ddd; border-radius: 8px; padding: 1rem; }
    .card h2 { font-size: 1rem; margin: 0 0 .5rem 0; color: #222; }
    canvas { max-width: 640px; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>Répartition des études</h1>
    <p>Total études: <strong>${total}</strong></p>
    <canvas id="chart" width="640" height="400"></canvas>
    <div class="numbers">
      <p>Avec forecasting: <strong>${ok}</strong> (${pctOk}%)</p>
      <p>Sans forecasting: <strong>${ko}</strong> (${pctKo}%)</p>
    </div>
    <div class="grid">
      <div class="card">
        <h2>Fiabilité des prix du marché (global)</h2>
        ${priceStats ? `<div class="mono">min=${priceStats.min ?? 'n/a'}<br/>max=${priceStats.max ?? 'n/a'}<br/>médiane=${priceStats.median ?? 'n/a'}</div>` : '<em>Aucune donnée</em>'}
      </div>
      <div class="card">
        <h2>Fiabilité du forecasting (global)</h2>
        ${forecastStats ? `<div class="mono">min=${forecastStats.min ?? 'n/a'}<br/>max=${forecastStats.max ?? 'n/a'}<br/>médiane=${forecastStats.median ?? 'n/a'}</div>` : '<em>Aucune donnée</em>'}
      </div>
    </div>
  </div>
  <script>
    const ctx = document.getElementById('chart').getContext('2d');
    const data = {
      labels: ['Avec forecasting', 'Sans forecasting'],
      datasets: [{
        data: [${ok}, ${ko}],
        backgroundColor: ['#2a9d8f', '#e76f51'],
      }]
    };
    new Chart(ctx, { type: 'pie', data });
  </script>
</body>
</html>`;
}

function main() {
  const args = parseArgs(process.argv);
  const counts = readCounts(args.inFile);
  ensureDirFor(args.outFile);
  fs.writeFileSync(args.outFile, makeHtml(counts), 'utf-8');
  console.log(`Report generated: ${args.outFile}`);
}

if (require.main === module) {
  main();
}
