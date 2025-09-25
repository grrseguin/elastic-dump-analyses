#!/usr/bin/env node
/**
 * Aggregate persisted availability results and generate a pie chart HTML report.
 *
 * Usage:
 *   node cli/aggregate_results.js --in-file cli/output/evolution_availability.ndjson --out-file cli/output/report.html
 */

const fs = require('fs');
const path = require('path');

function parseArgs(argv) {
  const args = { inFile: 'cli/output/evolution_availability.ndjson', outFile: 'cli/output/report.html' };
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

function readCounts(ndjsonPath) {
  let ok = 0, ko = 0, total = 0;
  if (!fs.existsSync(ndjsonPath)) return { ok, ko, total };
  const lines = fs.readFileSync(ndjsonPath, 'utf-8').split(/\r?\n/);
  for (const line of lines) {
    const t = line.trim();
    if (!t) continue;
    try {
      const obj = JSON.parse(t);
      if (obj && typeof obj.available === 'boolean') {
        total += 1;
        if (obj.available) ok += 1; else ko += 1;
      }
    } catch (_) {}
  }
  return { ok, ko, total };
}

function makeHtml({ ok, ko, total }) {
  const pctOk = total ? ((ok / total) * 100).toFixed(1) : '0.0';
  const pctKo = total ? ((ko / total) * 100).toFixed(1) : '0.0';
  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Répartition des études avec/sans taux d'évolution</title>
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"></script>
  <style>
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; margin: 2rem; }
    .wrap { max-width: 800px; margin: 0 auto; }
    .numbers { margin-top: 1rem; color: #333; }
    canvas { max-width: 640px; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>Répartition des études</h1>
    <p>Total études: <strong>${total}</strong></p>
    <canvas id="chart" width="640" height="400"></canvas>
    <div class="numbers">
      <p>Avec taux d'évolution (prix disponible): <strong>${ok}</strong> (${pctOk}%)</p>
      <p>Sans taux d'évolution (prix indisponible): <strong>${ko}</strong> (${pctKo}%)</p>
    </div>
  </div>
  <script>
    const ctx = document.getElementById('chart').getContext('2d');
    const data = {
      labels: ['Avec taux', 'Sans taux'],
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
