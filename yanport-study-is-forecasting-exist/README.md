Project setup

Requirements
- Node.js 18+

Node CLI
1. Process the dump (NDJSON) in chunks and persist results (id, hasForecasting, priceReliability, forecastReliability)
```shell
  cd yanport-study-is-forecasting-exist
  node ./process_dump.js --input ./data/yanport-study-dump-20250601-20250615.json --input ./data/yanport-study-dump-20250616-20250630.json --input ./data/yanport-study-dump-20250701-20250715.json --input ./data/yanport-study-dump-20250716-20250731.json --input ./data/yanport-study-dump-20250801-20250815.json --input ./data/yanport-study-dump-20250816-20250831.json --input ./data/yanport-study-dump-20250901-20250915.json --input ./data/yanport-study-dump-20250916-20250930.json --chunk-size 1000 --out-file ./output/yanport-study-is-forecasting-exist-20250601-to-20250930.ndjson
```

   - You can pass multiple --input files.
   - The script appends results and de-duplicates by study id.
   - For each étude, the output record is:
     { id: string, hasForecasting: boolean, priceReliability: {min,max,median}|null, forecastReliability: {min,max,median}|null }

2. Generate the distribution chart as an HTML report
```shell
  cd yanport-study-is-forecasting-exist
  node ./aggregate_results.js --in-file ./output/yanport-study-is-forecasting-exist-20250601-to-20250930.ndjson --out-file ./output/yanport-study-report-20250601-to-20250930.html
```

   - Open the generated HTML in your browser to see the pie chart and global reliability stats.
