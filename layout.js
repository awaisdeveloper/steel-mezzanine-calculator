/**
 * Walls, staircase and handrail layout, shared by price, material list and 3D view.
 * Each side is measured in metres from its LEFT corner, seen from outside.
 */
const STAIR = { width: 0.9, landing: 1.0, slope: 1.3, floorDepth: 0.3, inset: 0.1 };
const SIDES = ["front", "right", "back", "left"];

function planLayout(i) {
  const lengthOf = (s) => (s === "front" || s === "back" ? i.length : i.width);
  const walls = i.walls || {};
  const open = SIDES.filter((s) => !walls[s]);
  let stair = null, error = null;

  if (i.staircase === "straight" || i.staircase === "along") {
    const side = i.stairSide, len = lengthOf(side), W = STAIR.width;
    const run = (i.height + STAIR.floorDepth) * STAIR.slope;
    const along = i.staircase === "along";
    const need = along ? STAIR.landing + run : W;          // space needed on that side
    const opening = along ? STAIR.landing : W;             // gap in the handrail
    if (walls[side]) error = "The staircase side is against a wall. Choose an open side.";
    else if (need > len + 1e-9)
      error = `This side is too short for that staircase: it needs ${need.toFixed(1)} m.`;
    else {
      const inset = Math.min(STAIR.inset, (len - need) / 2);
      const from = i.stairPos === "left" ? inset : i.stairPos === "right" ? len - need - inset : (len - need) / 2;
      // "along" stairs have the landing at the top and run towards the farther corner.
      const reverse = along && i.stairPos === "right";
      stair = {
        type: i.staircase, side, run, reverse,
        openFrom: reverse ? from + run : from,
        openTo: (reverse ? from + run : from) + opening,
      };
    }
  }

  const rail = [];
  open.forEach((side) => {
    const len = lengthOf(side);
    const pieces = stair && stair.side === side ? [[0, stair.openFrom], [stair.openTo, len]] : [[0, len]];
    pieces.forEach(([from, to]) => { if (to - from > 0.05) rail.push({ side, from, to }); });
  });
  let railLength = rail.reduce((sum, r) => sum + r.to - r.from, 0);
  // Landing: outer edge plus the end away from the flight.
  if (stair && stair.type === "along") railLength += STAIR.landing + STAIR.width;

  return { open, stair, rail, railLength, error, lengthOf };
}

/** Reads the calculator form into one plain object. */
function readForm(form) {
  const f = form.elements, get = (n) => f.namedItem(n);
  const num = (n) => parseFloat(get(n).value);
  return {
    length: num("length"), width: num("width"), height: num("height"), maxSpacing: num("maxSpacing"),
    load: get("load").value, decking: get("decking").value,
    walls: { front: get("wallFront").checked, right: get("wallRight").checked,
             back: get("wallBack").checked, left: get("wallLeft").checked },
    staircase: get("staircase").value, stairSide: get("stairSide").value, stairPos: get("stairPos").value,
    gates: parseInt(get("gates").value, 10) || 0, installation: get("installation").checked,
  };
}

if (typeof module !== "undefined") module.exports = { STAIR, planLayout, readForm };
