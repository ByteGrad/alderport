# Alderport coordinate contract

Use meters, right-handed Three.js space. A record's center is (east_m, height_m / 2, −north_m). Its box dimensions are (width_m, height_m, depth_m). The terrace camera eye is [−36,48,0] and the light is [72,30,−900]. Use a 28 degree vertical field of view at the terrace. The lighthouse is a landmark outside the register. Do not count it as a building. Place the shore at north 680. Use the beacon center as the test target.

- src/data.js exports validate(raw) returning a new array sorted by id, and obstruction(rows) returning the nearest blocking record or null. Accept an array or a data wrapper. Use the 11 fields shown in fixtures/plan.json. Expect 21 unique AP-01 through AP-21 IDs, 18 Built and 3 Proposed. Preserve signs and validate finite numeric fields. The import script compares all fields against the appropriate fixture before writing files.
- src/towers.js exports buildTower(row) returning a THREE.Group with userData.id. Place the tower in world coordinates. Make the architecture worker responsible for placement.
- src/harbor.js exports buildHarbor(scene) returning a function update(seconds, dusk). Leave towers and camera controls to the other modules.
- src/main.js loads public/live-plan.json or fixtures/plan.json for Existing and Proposed. Filter Built only for Existing. Load public/live-revision.json or fixtures/revision.json for Revised. Prefer a valid import and label fixtures as Sample. Vite serves public files from the site root. The coordinator handles projection, click selection, UI, integration and verification.
- Deliver a working view first. Dusk, lighting polish, animated boats and a smooth camera flight are optional second-pass refinements.
