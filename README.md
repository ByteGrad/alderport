# Alderport · Can you still see the lighthouse?

[Explore the city](https://bytegrad.github.io/alderport/city/) · [Planning register](https://bytegrad.github.io/alderport/register/) · [Prompts](prompts/)

This is the Three.js app built in ByteGrad’s Codex swarming video, sponsored by [Bright Data Scraper Studio](https://brightdata.com/products/web-scraper/studio). The planning register is a site we created for this project. The buildings and proposals are illustrative.

**Try it in 15 seconds.** Choose **Terrace**, then **Proposed**. Move the timeline from 2030 to 2029 and back. The two earlier proposals leave the lighthouse visible. Linden Tower blocks it in 2030.

The app starts in Existing and reads a local snapshot of the [Alderport waterfront register](https://bytegrad.github.io/alderport/register/). Revised retains its independent sample file and differs from the register even for built towers.

## Run locally

The included data runs without an account or API key. Use a current Node.js installation with npm and a browser with WebGL 2 enabled. From the project directory, run the following commands.

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Open the local address printed by Vite. Run `npm test` to check validation, timeline filtering, intersections, generated geometry, selection and camera framing. Run `npm run build` and then `npm run preview` to serve the production bundle locally.

## Compare the plans

| View | Records used | Result |
| --- | --- | --- |
| Existing | Built records from the original plan | Visible |
| Proposed | All records from the original plan | Linden Tower blocks the beacon 382.80 m from the terrace |
| Revised | All records from the revised plan | Visible |

Selecting a plan takes the timeline to its last year. Slide back to show only records completed by the selected year. The register adds Foundry Square in 2028, East Pier Residences in 2029 and Linden Tower in 2030. The terrace remains the fixed observation point even for years before the apartment was built.

- Drag to orbit in Aerial or look around in Terrace. Shift-drag or right-drag to pan in Aerial. Scroll or pinch to zoom.
- Choose Terrace to move to the apartment. The default 28° vertical field of view can be magnified. Reset with **R** or the target button.
- Select a study building in the scene or open the building list on the right. Select the obstruction name on the result panel to inspect the first blocking building.
- The solid orange line ends at the first contact. The dashed white line continues to the hidden beacon. A clear path is mint green. Turn off Sightline for an unobstructed look at the model.
- Switch between daylight and dusk with the sun and moon buttons. All plans and lighting modes use the same coordinates.

## Reproduce the workflow

We used GPT-6.3 Astra in Codex with Ultra for the build and Medium for the data connection. The app uses Three.js 0.187.0 and Vite 8.4.4. The project was tested with Node.js 26.8.2.

1. [Build prompt](prompts/build.txt) — one coordinating agent and three subagents covering visibility calculations, architecture and the surrounding environment. The shared coordinates let them work in parallel.
2. [Connection prompt](prompts/connect.txt) — Codex used the Bright Data CLI to build and run a Discovery scraper against our own public table. The prompt assumes you have authenticated.
3. [Discovery prompt](prompts/discovery.txt) — the exact scraper specification for the collector used here. The run returned 21 rows. The checked-in snapshot contains all 11 fields per building, without request metadata.

### Optional live refresh

Use your own account and collector. Check [free tier availability](https://docs.brightdata.com/general/account/billing-and-pricing/free-tier) and [pricing](https://brightdata.com/pricing/web-scraper/studio) first. Live runs may incur charges. Keep credentials outside this repository.

```sh
npx -y @brightdata/cli@0.4.3 login
npx -y @brightdata/cli@0.4.3 scraper create https://bytegrad.github.io/alderport/register/ "$(cat prompts/discovery.txt)" --timeout 1200 --pretty
```

When creation completes, replace the example ID below with your returned Collector ID.

```sh
export BRIGHTDATA_COLLECTOR_ID="c_REPLACE_ME"
npm run refresh:register
npm test
```

The public copy takes the ID from the environment. The refresh script runs the saved scraper and validates the response before replacing only `src/data/register.json`. A browser import overrides the bundled snapshot until you restore the default plans.

### If the page changes

The agent used a [targeted repair prompt](prompts/repair.txt) for a network configuration issue during this build. That was a manual repair, separate from Auto Self-Healing. Only run a repair when needed. Describe the actual issue to `bdata scraper heal`, review the proposed code and preview, then use `bdata scraper approve` to publish a verified fix. The Collector ID stays the same.

For future runs, Auto Self-Healing can initiate repairs on configured success-rate drops or supported errors. With Auto save code off, a reviewer approves the change. With it on, successful fixes can publish automatically.

## Import building files

Use **Import** and choose the original and revised files separately. The app validates each file before replacing that plan. A successful import opens the corresponding view. A browser with local storage enabled remembers the last files for this origin. **Restore default plans** removes the saved imports. Keep your original JSON files separately.

Each file contains 21 complete records, 18 with status `Built` and 3 with status `Proposed`. Include unchanged records in both files. Use the same ID for the same building in both plans. Both plans can be downloaded from the import window or found in [register.json](src/data/register.json) and [revised.json](src/data/revised.json).

Supply a JSON array, or an object whose `buildings`, `records`, `data` or `results` field holds the array. Each row has this form.

```json
{
  "id": "AP-20",
  "name": "Linden Tower",
  "status": "Proposed",
  "use": "Mixed use",
  "year": 2030,
  "height_m": 137,
  "floors": 37,
  "east_m": 29,
  "north_m": 400,
  "width_m": 42,
  "depth_m": 40
}
```

IDs must be unique within each file. Names and uses must contain text. Floors and years are positive integers. Heights and footprint dimensions must be positive. Numeric strings are accepted. Use metres without unit suffixes.

## Coordinates and analysis

One scene unit is one metre. Records give the **centre** of the footprint. East maps to positive X, north to negative Z and elevation to Y. Width runs east to west and depth north to south. Ground level is zero. The shoreline starts 680 m north. The camera is at `[-36, 48, 0]` and the lantern is at `[72, 30, -900]`, about 906.64 m away.

The algorithm clips that finite segment against each active building's solid axis-aligned rectangular envelope from ground to roof. It sorts intersections by distance to the terrace. Touching a corner or roof counts as an obstruction. The one exception is a ray starting on a wall and immediately travelling out of the building. A terrace position strictly inside an imported envelope will correctly report a hit at zero distance.

Only the 21 study records affect the result. The streets, greenery, background buildings and terrain are illustrative. The analysis tests the centre of the beacon. It does not measure visibility of the entire lighthouse, glass transparency, setbacks, detailed roof shapes or changes in ground elevation. Verify record positions and dimensions before drawing conclusions about the actual neighborhood.
