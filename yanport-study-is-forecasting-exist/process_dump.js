#!/usr/bin/env node
/**
 * Process Yanport studies NDJSON dump in chunks and persist availability results.
 *
 * Usage examples:
 *   node ./process_dump.js --input data/yanport-study-dump-20250601-to-20250615.json --chunk-size 1000 --out-file ./output/yanport-study-is-forecasting-exist.ndjson
 *   node ./process_dump.js --input file1.json --input file2.json
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');

function ensureDir(p) {
  const dir = path.dirname(p);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function parseArgs(argv) {
  const args = { inputs: [], chunkSize: 1000, outFile: './output/yanport-study-is-forecasting-exist.ndjson' };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--input' || a === '-i') {
      args.inputs.push(argv[++i]);
    } else if (a === '--chunk-size' || a === '-c') {
      args.chunkSize = parseInt(argv[++i], 10) || 1000;
    } else if (a === '--out-file' || a === '-o') {
      args.outFile = argv[++i];
    } else if (a === '--help' || a === '-h') {
      console.log('Usage: node ./process_dump.js --input <file> [--input <file> ...] [--chunk-size 1000] [--out-file ./output/yanport-study-is-forecasting-exist.ndjson]');
      process.exit(0);
    } else {
      // Treat as input if looks like a file path
      if (!a.startsWith('--')) args.inputs.push(a);
    }
  }
  if (args.inputs.length === 0) {
    console.error('Error: at least one --input file is required');
    process.exit(1);
  }
  return args;
}

function get(obj, pathArr, def = undefined) {
  let cur = obj;
  for (const key of pathArr) {
    if (cur == null) return def;
    cur = cur[key];
  }
  return cur === undefined ? def : cur;
}

function pickPoints(source, marketingType) {
  // marketingType: 'SALE' | 'RENT'
  if (marketingType === 'SALE') {
    return (
      get(source, ['content', 'saleStats', 'priceM2Evolution', 'points']) ||
      []
    );
  } else if (marketingType === 'RENT') {
    return (
      get(source, ['content', 'rentStats', 'priceM2Evolution', 'points']) ||
      []
    );
  } else {
    // Unknown -> try both
    return (
      get(source, ['content', 'saleStats', 'priceM2Evolution', 'points']) ||
      get(source, ['content', 'rentStats', 'priceM2Evolution', 'points']) ||
      []
    );
  }
}

function pickForecastPoints(source, marketingType) {
  if (marketingType === 'SALE') {
    return get(source, ['content', 'saleStats', 'forecastPriceM2Evolution', 'points']) || [];
  } else if (marketingType === 'RENT') {
    return get(source, ['content', 'rentStats', 'forecastPriceM2Evolution', 'points']) || [];
  } else {
    return (
      get(source, ['content', 'saleStats', 'forecastPriceM2Evolution', 'points']) ||
      get(source, ['content', 'rentStats', 'forecastPriceM2Evolution', 'points']) ||
      []
    );
  }
}

function isYYYYMMDD(str) {
  return typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str);
}

function forecastPointPassesCriteria(p) {
  if (!p) return false;
  // x must be a string date YYYY-MM-DD
  if (!isYYYYMMDD(p.x)) return false;
  const y = p.y;
  if (!y || y.forecast !== true) return false;
  const v = y && y.values ? (y.values['50.0'] ?? y.values['50'] ?? y.values[50]) : null;
  if (v == null) return false;
  const num = typeof v === 'number' ? v : Number(v);
  return isFinite(num) && num > 0;
}

function extractReliabilityScoresFromPricePoints(points) {
  if (!Array.isArray(points)) return [];
  const scores = [];
  for (const p of points) {
    const s = p && p.y && p.y.reliability && p.y.reliability.score;
    const num = typeof s === 'number' ? s : Number(s);
    if (isFinite(num)) scores.push(num);
  }
  return scores;
}

function extractReliabilityScoresFromForecastPoints(points) {
  if (!Array.isArray(points)) return [];
  const scores = [];
  for (const p of points) {
    const s = p && p.score;
    const num = typeof s === 'number' ? s : Number(s);
    if (isFinite(num)) scores.push(num);
  }
  return scores;
}

function statsFromNumbers(arr) {
  if (!Array.isArray(arr) || arr.length === 0) return { min: null, max: null, median: null };
  const a = arr.slice().sort((x, y) => x - y);
  const min = a[0];
  const max = a[a.length - 1];
  const mid = Math.floor(a.length / 2);
  const median = a.length % 2 === 0 ? (a[mid - 1] + a[mid]) / 2 : a[mid];
  return { min, max, median };
}

async function buildExistingIdSet(outFile) {
  const ids = new Set();
  if (!fs.existsSync(outFile)) return ids;
  const rl = readline.createInterface({ input: fs.createReadStream(outFile), crlfDelay: Infinity });
  for await (const line of rl) {
    const t = line.trim();
    if (!t) continue;
    try {
      const obj = JSON.parse(t);
      if (obj && obj.id) ids.add(obj.id);
    } catch (_) {}
  }
  return ids;
}

async function processFile(inputPath, outStream, existingIds, chunkSize) {
  const rl = readline.createInterface({ input: fs.createReadStream(inputPath), crlfDelay: Infinity });
  let processed = 0;
  let written = 0;
  for await (const line of rl) {
    const t = line.trim();
    if (!t) continue;
    let doc;
    try {
      doc = JSON.parse(t);
    } catch (e) {
      continue; // skip invalid json lines
    }
    const id = get(doc, ['_source', 'id']) || doc._id || null;
    if (!id) continue;
    if (existingIds.has(id)) {
      processed++;
      if (processed % chunkSize === 0) {
        await new Promise(r => setImmediate(r));
      }
      continue;
    }

    const source = doc && doc._source;
    const marketingType = get(source, ['property', 'marketing', 'type']);
    const pricePoints = pickPoints(source, marketingType);
    const forecastPoints = pickForecastPoints(source, marketingType);

    const hasForecasting = Array.isArray(forecastPoints) && forecastPoints.some(forecastPointPassesCriteria);

    const priceReliabilityScores = extractReliabilityScoresFromPricePoints(pricePoints);
    const forecastReliabilityScores = extractReliabilityScoresFromForecastPoints(forecastPoints);

    const priceReliability = statsFromNumbers(priceReliabilityScores);
    const forecastReliability = statsFromNumbers(forecastReliabilityScores);

    const rec = { id, hasForecasting, priceReliability, forecastReliability };
    outStream.write(JSON.stringify(rec) + '\n');
    existingIds.add(id);
    processed++;
    written++;
    if (processed % chunkSize === 0) {
      await new Promise(r => setImmediate(r));
    }
  }
  return { processed, written };
}

async function main() {
  const args = parseArgs(process.argv);
  ensureDir(args.outFile);
  const existingIds = await buildExistingIdSet(args.outFile);
  const outStream = fs.createWriteStream(args.outFile, { flags: 'a' });
  let totalProcessed = 0;
  let totalWritten = 0;
  for (const input of args.inputs) {
    console.log(`Processing: ${input}`);
    const { processed, written } = await processFile(input, outStream, existingIds, args.chunkSize);
    totalProcessed += processed;
    totalWritten += written;
    console.log(`  Done. processed=${processed} (appended=${written})`);
  }
  outStream.end();
  console.log(`All done. Total processed=${totalProcessed}, appended=${totalWritten}. Output -> ${args.outFile}`);
}

if (require.main === module) {
  main().catch(err => {
    console.error(err);
    process.exit(1);
  });
}
