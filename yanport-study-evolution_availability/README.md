Project setup

Requirements
- Node.js 18+

Node CLI
1. Process the dump (NDJSON) in chunks and persist results (id -> available boolean)
```shell
  cd yanport-study-evolution_availability
  node ./process_dump.js --input ./data/yanport-study-dump-20240601-20240615.json --chunk-size 1000 --out-file ./output/yanport-study-evolution_availability-20240601-to-20240615.ndjson
```

   - You can pass multiple --input files.
   - The script appends results and de-duplicates by study id.

2. Generate the distribution chart as an HTML report
```shell
  cd yanport-study-evolution_availability
  node ./aggregate_results.js --in-file ./output/yanport-study-evolution_availability-20240601-to-20240615.ndjson --out-file ./output/yanport-study-report-20240601-to-20250615.html
```

   - Open cli/output/report.html in your browser to see the pie chart.
