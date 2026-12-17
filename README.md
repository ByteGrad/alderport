# Alderport

A fictional waterfront planning register for a web data and 3D visualization workshop. All records are invented. You can use these pages to test data collection.

* [Original table](https://bytegrad.github.io/alderport/register/)
* [Same records as cards](https://bytegrad.github.io/alderport/redesign/)
* [Amended plan](https://bytegrad.github.io/alderport/revision/)

Coordinates are in local meters. Each row describes the center, footprint and height of a tower. There are no real properties or planning decisions here.

## Run the reference implementation

Use Node 22.12+ and npm. From the repository root run `npm ci`, `npm test`, then `npm run dev`. Open the URL Vite prints. The viewer starts with synthetic sample data. No Bright Data account is needed for this path. Try **Fly in**, select **Proposed**, then **Revised**. Drag in the aerial view to orbit. Click a tower, scrub the existing skyline by year, switch to dusk or press H to hide controls. The view test checks a straight segment to the center of the beacon against the recorded rectangular building volumes. Decorative trees, roof equipment and the apparent size of the light are outside the calculation.

## Collect the same records with Bright Data Scraper Studio

Bright Data sponsors this demo. Use only the invented records linked above. Look at [current terms and page pricing](https://brightdata.com/pricing/web-scraper/studio) first. Collection may use your account allowance. Do not commit credentials or collector output. In Bash or zsh, start at the repository root.

```sh
source scripts/session.sh
bdata --version
bdata login
bdata budget --json
bdata scraper create "$ROOT_URL/register/" "$(cat prompts/create.txt)" --timeout 1500 --pretty -o .runs/create.json
ID=$(collector_id)
echo "$ID"
bdata scraper run "$ID" "$ROOT_URL/register/" --pretty -o .runs/plan.json
npm run import -- .runs/plan.json plan
```

Open the run file to inspect the JSON. The importer validates all records and prints a formatted example. Refresh the viewer. An Imported label means a local validated file is present. The original, redesign and revision are three public snapshots on the same host, so the exercise can be repeated without changing a live site. Pass each URL explicitly to the same collector.

```sh
bdata scraper run "$ID" "$ROOT_URL/redesign/" --pretty -o .runs/cards.json
npm run import -- .runs/cards.json repair
```

If the layout change broke collection, request a repair. If it already works, skip the repair. Verify which URL the scraper actually loaded. A fixed URL can silently return the first table again.

```sh
bdata scraper heal "$ID" "$(cat prompts/heal.txt)" --timeout 1200 --pretty -o .runs/heal.json
```

Inspect the proposed changes and sample rows. Only if the job is waiting for approval and you accept the changes, run the approval step below. The save option requests saving after you explicitly approve. The separate Auto Self-Healing feature has its own rules and save setting.

```sh
bdata scraper approve "$ID" --auto-save --timeout 1200 --pretty
bdata scraper run "$ID" "$ROOT_URL/redesign/" --pretty -o .runs/repaired.json
npm run import -- .runs/repaired.json repair
```

Finally, load the amended plan and refresh the viewer.

```sh
bdata scraper run "$ID" "$ROOT_URL/revision/" --pretty -o .runs/revision.json
npm run import -- .runs/revision.json revision
```

The importer ignores extra metadata and validates the data against the published exercise. It rejects empty, partial or unexpected records without replacing the last valid file. The reference app has a combined renderer in src/main.js. To try the parallel build yourself, start with the separate starter branch, use CONTRACT.md and paste prompts/swarm.txt.

[Try the sample scene online](https://bytegrad.github.io/alderport/city/) or [open the starter branch](https://github.com/ByteGrad/alderport/tree/starter). The hosted scene uses sample records. Local imports only affect your own Vite instance.
