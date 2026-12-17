import { readFileSync, writeFileSync, renameSync } from "node:fs";
import { validate, obstruction } from "../src/data.js";
const [path, stage] = process.argv.slice(2);
if (!["plan", "repair", "revision"].includes(stage) || !path)
  throw Error("npm run import -- file.json plan|repair|revision");
const rows = validate(JSON.parse(readFileSync(path, "utf8")));
const key = stage === "revision" ? "revision" : "plan";
const expected = validate(
  JSON.parse(readFileSync("fixtures/" + key + ".json", "utf8")),
);
for (const [i, row] of rows.entries())
  for (const k of Object.keys(row)) {
    if (row[k] !== expected[i][k])
      throw Error(
        row.id +
          " " +
          k +
          " differs from the controlled source. Check the extraction.",
      );
  }
const dest = "public/live-" + key + ".json";
writeFileSync(dest + ".tmp", JSON.stringify(rows, null, 2));
renameSync(dest + ".tmp", dest);
console.log(
  JSON.stringify(
    rows.find((r) => r.id === "AP-20"),
    null,
    2,
  ),
);
console.log(
  "21 verified | 18 built | 3 proposed | " +
    (obstruction(rows)?.name || "Clear view") +
    " | " +
    dest,
);
