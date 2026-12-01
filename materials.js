/**
 * Column grid and material list.
 * SAMPLE DATA ONLY: profiles are chosen by load class and are NOT checked against
 * span or height. Replace with the design company's approved table.
 */
const MATERIALS = {
  joistSpacing: 0.6,                          // m, centre to centre
  joist: { label: "Timber 45×195", width: 0.045, depth: 0.195 },
  spacingLimits: { min: 2, max: 6 },          // max column spacing input (m)
  kgPerM: { IPE200: 22.4, IPE240: 30.7, IPE270: 36.1, HEB240: 83.2, UPN160: 18.8 }, // to be verified
  presets: {
    light:  { column: "IPE240", beam: "IPE240" },
    medium: { column: "IPE240", beam: "IPE270" },
    heavy:  { column: "IPE240", beam: "HEB240" },
  },
  stringer: "UPN160",
};

/** Number of equal parts so that no part is longer than `max`. */
function parts(len, max) { return Math.max(1, Math.ceil(len / max - 1e-9)); }

/** `layout` is the result of planLayout(i). Returns null if the input is invalid. */
function takeOff(i, layout, M = MATERIALS) {
  const preset = M.presets[i.load], s = M.spacingLimits;
  if (!preset || !(i.length > 0 && i.width > 0 && i.height > 0) ||
      !(i.maxSpacing >= s.min && i.maxSpacing <= s.max)) return null;
  const baysL = parts(i.length, i.maxSpacing), baysW = parts(i.width, i.maxSpacing);
  const columns = (baysL + 1) * (baysW + 1);
  const rows = [];
  const steel = (item, profile, qty, metres) =>
    rows.push({ item, profile, qty, metres, kg: metres * M.kgPerM[profile] });

  steel("Columns", preset.column, columns, columns * i.height);
  // Main beams run along the length, cross beams across the width, on every column line.
  steel("Main beams", preset.beam, (baysW + 1) * baysL, (baysW + 1) * i.length);
  steel("Cross beams", preset.beam, (baysL + 1) * baysW, (baysL + 1) * i.width);
  const st = layout.stair;
  if (st) steel("Stair stringers", M.stringer, 2, 2 * Math.hypot(st.run / 1.3, st.run));
  const steelKg = rows.reduce((sum, r) => sum + r.kg, 0);

  // Timber joists span across the width, between the main beams.
  const lines = parts(i.length, M.joistSpacing) + 1;
  rows.push({ item: "Floor joists", profile: M.joist.label, qty: lines * baysW, metres: lines * i.width, kg: null });

  return {
    rows, columns, steelKg,
    spacingL: i.length / baysL, spacingW: i.width / baysW,
    deckM2: i.length * i.width, handrailM: layout.railLength,
  };
}

if (typeof module !== "undefined") module.exports = { MATERIALS, takeOff, parts };
