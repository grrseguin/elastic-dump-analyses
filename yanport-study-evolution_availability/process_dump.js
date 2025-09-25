#!/usr/bin/env node
/**
 * Process Yanport studies NDJSON dump in chunks and persist availability results.
 *
 * Usage examples:
 *   node ./process_dump.js --input data/yanport-study-dump-20250601-to-20250615.json --chunk-size 1000 --out-file ./output/evolution_availability.ndjson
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
  const args = { inputs: [], chunkSize: 1000, outFile: './output/evolution_availability.ndjson' };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--input' || a === '-i') {
      args.inputs.push(argv[++i]);
    } else if (a === '--chunk-size' || a === '-c') {
      args.chunkSize = parseInt(argv[++i], 10) || 1000;
    } else if (a === '--out-file' || a === '-o') {
      args.outFile = argv[++i];
    } else if (a === '--help' || a === '-h') {
      console.log('Usage: node ./process_dump.js --input <file> [--input <file> ...] [--chunk-size 1000] [--out-file ./output/evolution_availability.ndjson]');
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

function dateToUTCStartOfDay(d) {
  const dt = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
  return dt;
}

function getPrevQuarterStart(creationDate) {
  // creationDate: Date (UTC)
  const y = creationDate.getUTCFullYear();
  const m = creationDate.getUTCMonth(); // 0..11
  const currentQuarterStartMonth = Math.floor(m / 3) * 3; // 0,3,6,9
  let prevQMonth = currentQuarterStartMonth - 3;
  let year = y;
  if (prevQMonth < 0) {
    prevQMonth += 12;
    year -= 1;
  }
  return new Date(Date.UTC(year, prevQMonth, 1, 0, 0, 0, 0));
}

function parseAnyDate(value) {
  // Accepts ISO string, epoch seconds (10 digits), epoch ms (13 digits), or Date
  if (value == null) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
  if (typeof value === 'number') {
    // Heuristic: seconds if < 1e12
    const ms = value < 1e12 ? value * 1000 : value;
    const d = new Date(ms);
    return isNaN(d.getTime()) ? null : d;
  }
  if (typeof value === 'string') {
    const v = value.trim();
    if (!v) return null;
    if (/^\d{10}$/.test(v)) {
      const d = new Date(parseInt(v, 10) * 1000);
      return isNaN(d.getTime()) ? null : d;
    }
    if (/^\d{13}$/.test(v)) {
      const d = new Date(parseInt(v, 10));
      return isNaN(d.getTime()) ? null : d;
    }
    const d = new Date(v);
    return isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function normalizeXToUTCDate(x) {
  const d = parseAnyDate(x);
  if (!d) return null;
  return dateToUTCStartOfDay(d);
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
      get(source, ['content', 'saleStats', 'forecastPriceM2Evolution', 'points']) ||
      []
    );
  } else if (marketingType === 'RENT') {
    return (
      get(source, ['content', 'rentStats', 'priceM2Evolution', 'points']) ||
      get(source, ['content', 'rentStats', 'forecastPriceM2Evolution', 'points']) ||
      []
    );
  } else {
    // Unknown -> try both
    return (
      get(source, ['content', 'saleStats', 'priceM2Evolution', 'points']) ||
      get(source, ['content', 'saleStats', 'forecastPriceM2Evolution', 'points']) ||
      get(source, ['content', 'rentStats', 'priceM2Evolution', 'points']) ||
      get(source, ['content', 'rentStats', 'forecastPriceM2Evolution', 'points']) ||
      []
    );
  }
}

function extractPriceY(p) {
  const y = p && p.y;
  if (y == null) return null;
  // Try common shapes
  // 1) y.values['50.0']
  if (y.values && (y.values['50.0'] != null)) return y.values['50.0'];
  // 2) y.values['50']
  if (y.values && (y.values['50'] != null)) return y.values['50'];
  // 3) y.values[50]
  if (y.values && (y.values[50] != null)) return y.values[50];
  // 4) y.value or y.median
  if (y.value != null) return y.value;
  if (y.median != null) return y.median;
  return null;
}

function hasPrevQuarterPrice(doc) {
  const source = doc && doc._source;
  if (!source) return false;
  const creationDateRaw = source.creationDate;
  const creation = parseAnyDate(creationDateRaw);
  if (!creation) return false;
  const targetDate = getPrevQuarterStart(creation);

  const marketingType = get(source, ['property', 'marketing', 'type']);
  const points = pickPoints(source, marketingType);
  if (!Array.isArray(points) || points.length === 0) return false;

  for (const p of points) {
    const x = normalizeXToUTCDate(p && p.x);
    if (!x) continue;
    if (x.getTime() !== targetDate.getTime()) continue;
    const price = extractPriceY(p);
    if (price == null) return false; // date found but price missing -> unavailable
    // Price can be 0? Consider 0 as missing/unavailable for our purpose
    if (typeof price === 'number') return isFinite(price) && price > 0;
    // Try parse number from string
    const num = Number(price);
    return isFinite(num) && num > 0;
  }
  return false; // date not found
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
    const available = !!hasPrevQuarterPrice(doc);
    const rec = { id, available };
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
