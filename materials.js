/**
 * Column grid and material list.
 * SAMPLE DATA ONLY: profiles are chosen by load class and are NOT checked against
 * span or height. Replace with the design company's approved table.
 */
const MATERIALS = {
  secondarySpacing: 0.6,                      // m
  spacingLimits: { min: 2, max: 6 },          // max column spacing input (m)
  kgPerM: {                                   // nominal values, to be verified
    HEA100: 16.7, HEA120: 19.9, HEA140: 24.7,
    IPE140: 12.9, IPE160: 15.8, IPE200: 22.4, IPE240: 30.7, IPE270: 36.1, IPE330: 49.1,
    UPN160: 18.8,
  },
  presets: {
    light:  { column: "HEA100", primary: "IPE240", secondary: "IPE140" },
    medium: { column: "HEA120", primary: "IPE270", secondary: "IPE160" },
    heavy:  { column: "HEA140", primary: "IPE330", secondary: "IPE200" },
  },
  stringer: "UPN160",
};

/** Number of equal parts so that no part is longer than `max`. */
function parts(len, max) { return Math.max(1, Math.ceil(len / max - 1e-9)); }

/** i = {length,width,height,maxSpacing,load,openSides,staircase}. Returns null if invalid. */
function takeOff(i, M = MATERIALS) {
  const preset = M.presets[i.load], s = M.spacingLimits;
  if (!preset || !(i.length > 0 && i.width > 0 && i.height > 0) ||
      !(i.maxSpacing >= s.min && i.maxSpacing <= s.max)) return null;
  const baysL = parts(i.length, i.maxSpacing), baysW = parts(i.width, i.maxSpacing);
  const columns = (baysL + 1) * (baysW + 1);
  const rows = [];
  const steel = (item, profile, qty, metres) =>
    rows.push({ item, profile, qty, metres, kg: metres * M.kgPerM[profile] });

  steel("Columns", preset.column, columns, columns * i.height);
  // Primary beams run along the length, on every column line.
  steel("Primary beams", preset.primary, (baysW + 1) * baysL, (baysW + 1) * i.length);
  // Secondary beams run across the width, between primary beams.
  const lines = parts(i.length, M.secondarySpacing) + 1;
  steel("Secondary beams", preset.secondary, lines * baysW, lines * i.width);
  if (i.staircase === "straight")
    steel("Stair stringers", M.stringer, 2, 2 * Math.hypot(i.height, i.height * 1.3));

  const steelKg = rows.reduce((sum, r) => sum + r.kg, 0);
  const rail = [i.length, i.length, i.width, i.width].sort((a, b) => b - a)
    .slice(0, i.openSides || 0).reduce((sum, v) => sum + v, 0);
  return {
    rows, columns, steelKg,
    spacingL: i.length / baysL, spacingW: i.width / baysW,
    deckM2: i.length * i.width, handrailM: rail,
  };
}

if (typeof module !== "undefined") module.exports = { MATERIALS, takeOff, parts };
