export const eye = [-36, 48, 0],
  lamp = [72, 30, -900];
export function validate(raw) {
  const arr = [
    raw,
    raw?.data,
    raw?.results,
    raw?.records,
    raw?.items,
    raw?.[0]?.buildings,
    raw?.buildings,
  ].find((a) => Array.isArray(a) && a.length === 21);
  if (!arr) throw Error("Expected 21 records. Last valid file left intact.");
  const ids = new Set();
  const rows = arr
    .map((r) => {
      const row = {};
      for (const k of ["id", "name", "status", "use"]) {
        if (typeof r[k] !== "string" || !r[k].trim())
          throw Error("Missing " + k);
        row[k] = r[k].trim();
      }
      if (!/^AP-(0[1-9]|1\d|2[01])$/.test(row.id) || ids.has(row.id))
        throw Error("Invalid or duplicate ID");
      ids.add(row.id);
      if (!["Built", "Proposed"].includes(row.status))
        throw Error("Invalid status");
      for (const k of [
        "year",
        "height_m",
        "floors",
        "east_m",
        "north_m",
        "width_m",
        "depth_m",
      ]) {
        const v = r[k];
        if (
          !(
            typeof v === "number" ||
            (typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v.trim()))
          ) ||
          !Number.isFinite(+v) ||
          Math.abs(+v) > 3000 ||
          (k !== "east_m" && +v <= 0)
        )
          throw Error(row.id + " invalid " + k);
        row[k] = Number(v);
      }
      if (
        !Number.isInteger(row.floors) ||
        row.floors > 100 ||
        !Number.isInteger(row.year) ||
        row.year < 1900 ||
        row.year > 2050
      )
        throw Error("Bad year or floors");
      return row;
    })
    .sort((a, b) => a.id.localeCompare(b.id));
  if (
    rows.filter((r) => r.status === "Proposed").length !== 3 ||
    !rows.some((r) => r.east_m < 0)
  )
    throw Error("Check proposals and signed coordinates");
  return rows;
}
// A segment hits a box when all three axis intervals intersect inside [0,1].
export function obstruction(rows) {
  let nearest = Infinity,
    block = null;
  for (const a of rows) {
    let lo = 0,
      hi = 1;
    const center = [a.east_m, a.height_m / 2, -a.north_m];
    const size = [a.width_m, a.height_m, a.depth_m];
    for (let i = 0; i < 3; i++) {
      const delta = lamp[i] - eye[i],
        offset = center[i] - eye[i];
      const x = (offset - size[i] / 2) / delta,
        y = (offset + size[i] / 2) / delta;
      lo = Math.max(lo, Math.min(x, y));
      hi = Math.min(hi, Math.max(x, y));
    }
    if (lo <= hi && lo < nearest) {
      nearest = lo;
      block = a;
    }
  }
  return block;
}
