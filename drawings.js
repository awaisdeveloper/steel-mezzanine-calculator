/**
 * Layout drawing: one A4 landscape sheet as SVG (units = paper millimetres).
 * Plan, front and side views, material list and title block. Indicative only.
 * World coordinates are metres: x = length, z = width (front = +z), y = height.
 */
const DRAWING = {
  scales: [20, 25, 50, 75, 100, 150, 200, 250, 300],
  beamDepth: { IPE240: 0.24, IPE270: 0.27, HEB240: 0.24 },
  columnWidth: 0.12, railHeight: 1.1, rise: 0.19,
  cells: { plan: [8, 8, 118, 164], front: [130, 8, 102, 80], side: [130, 92, 102, 80] },  // x, y, w, h
};

/** Point on a side: s from its left corner seen from outside, out = away from the floor. */
function sidePoint(i, side, s, out) {
  const l = i.length / 2, w = i.width / 2;
  const f = { front: [-l, w, 1, 0, 0, 1], right: [l, w, 0, -1, 1, 0],
              back: [l, -w, -1, 0, 0, -1], left: [-l, -w, 0, 1, -1, 0] }[side];
  return [f[0] + f[2] * s + f[4] * out, f[1] + f[3] * s + f[5] * out];
}

/** Stair on plan: the two flight edges (top and bottom ends) and the landing corners. */
function stairShape(i, plan) {
  const st = plan.stair;
  if (!st) return null;
  const sw = STAIR.width, along = st.type === "along", dir = st.reverse ? -1 : 1;
  const start = st.reverse ? st.openFrom : st.openTo;
  const pos = along
    ? (t, w) => sidePoint(i, st.side, start + dir * st.run * t, 0.05 + sw * w)
    : (t, w) => sidePoint(i, st.side, st.openFrom + sw * w, st.run * t);
  const landing = along ? [[st.openFrom, 0], [st.openTo, 0], [st.openTo, sw + 0.05], [st.openFrom, sw + 0.05]]
    .map(([s, o]) => sidePoint(i, st.side, s, o)) : null;
  return { pos, landing };
}

function buildSheet(i, plan, list, info) {
  const P = MATERIALS.presets[i.load], d = DRAWING.beamDepth[P.beam];
  const top = i.height + d + 0.04, L = i.length, W = i.width;
  const stair = stairShape(i, plan);
  const mm = (m) => String(Math.round(m * 1000));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const out = [];
  const line = (x1, y1, x2, y2, cls) =>
    out.push(`<line class="${cls}" x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}"/>`);
  const rect = (x, y, w, h, cls) =>
    out.push(`<rect class="${cls}" x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}"/>`);
  const text = (x, y, s, cls = "t", rotate = 0) =>
    out.push(`<text class="${cls}" x="${x.toFixed(2)}" y="${y.toFixed(2)}"${rotate ? ` transform="rotate(${rotate} ${x.toFixed(2)} ${y.toFixed(2)})"` : ""}>${esc(s)}</text>`);
  // Dimension lines with 45° ticks.
  const tick = (x, y) => line(x - 0.9, y + 0.9, x + 0.9, y - 0.9, "dim");
  const dimH = (x1, x2, y, label) => { line(x1, y, x2, y, "dim"); tick(x1, y); tick(x2, y); text((x1 + x2) / 2, y - 1, label, "d"); };
  const dimV = (y1, y2, x, label) => { line(x, y1, x, y2, "dim"); tick(x, y1); tick(x, y2); text(x - 1, (y1 + y2) / 2, label, "d", -90); };

  // Footprint including the stair.
  let minX = -L / 2, maxX = L / 2, minZ = -W / 2, maxZ = W / 2;
  if (stair) [stair.pos(0, 0), stair.pos(0, 1), stair.pos(1, 0), stair.pos(1, 1), ...(stair.landing || [])]
    .forEach(([x, z]) => { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); });
  const high = top + DRAWING.railHeight;

  // One common scale for all views; 22 mm of each cell is kept for dimensions and titles.
  const C = DRAWING.cells, PAD = 22;
  const fits = (n) => [[maxX - minX, maxZ - minZ, C.plan], [maxX - minX, high, C.front], [maxZ - minZ, high, C.side]]
    .every(([w, h, c]) => w * 1000 / n <= c[2] - PAD && h * 1000 / n <= c[3] - PAD);
  const N = DRAWING.scales.find(fits) || DRAWING.scales[DRAWING.scales.length - 1];
  const k = 1000 / N;

  const xs = [], zs = [];
  const bl = parts(L, i.maxSpacing), bw = parts(W, i.maxSpacing);
  for (let a = 0; a <= bl; a++) xs.push(-L / 2 + L * a / bl);
  for (let a = 0; a <= bw; a++) zs.push(-W / 2 + W * a / bw);

  /* ---------- Plan ---------- */
  {
    const [cx, cy, cw, ch] = C.plan;
    const ox = cx + 14 + (cw - 14 - (maxX - minX) * k) / 2 - minX * k;
    const oy = cy + 8 + (ch - 22 - (maxZ - minZ) * k) / 2 - minZ * k;
    const X = (x) => ox + x * k, Y = (z) => oy + z * k;
    text(cx + cw / 2, cy + 3, "PLAN (floor boards removed)", "h");
    const joists = parts(L, MATERIALS.joistSpacing);
    for (let a = 0; a <= joists; a++) { const x = X(-L / 2 + L * a / joists); line(x, Y(-W / 2), x, Y(W / 2), "joist"); }
    zs.forEach((z) => line(X(-L / 2), Y(z), X(L / 2), Y(z), "beam"));
    xs.forEach((x) => line(X(x), Y(-W / 2), X(x), Y(W / 2), "beam"));
    const c = Math.max(1.6, DRAWING.columnWidth * k);
    xs.forEach((x) => zs.forEach((z) => rect(X(x) - c / 2, Y(z) - c / 2, c, c, "column")));
    SIDES.filter((s) => plan.open.indexOf(s) === -1).forEach((side) => {
      const a = sidePoint(i, side, 0, 0.12), b = sidePoint(i, side, plan.lengthOf(side), 0.12);
      line(X(a[0]), Y(a[1]), X(b[0]), Y(b[1]), "wall");
    });
    plan.rail.forEach((r) => {
      const a = sidePoint(i, r.side, r.from, 0), b = sidePoint(i, r.side, r.to, 0);
      line(X(a[0]), Y(a[1]), X(b[0]), Y(b[1]), "rail");
    });
    if (stair) {
      const seg = (p, q, cls) => line(X(p[0]), Y(p[1]), X(q[0]), Y(q[1]), cls);
      const steps = Math.ceil(top / DRAWING.rise);
      for (let t = 0; t <= steps; t++) seg(stair.pos(t / steps, 0), stair.pos(t / steps, 1), "thin");
      seg(stair.pos(0, 0), stair.pos(1, 0), "stair"); seg(stair.pos(0, 1), stair.pos(1, 1), "stair");
      if (stair.landing) stair.landing.forEach((p, n) => seg(p, stair.landing[(n + 1) % 4], "stair"));
      // Label sits just outside the stair, turned to follow side walls.
      const side = plan.stair.side, out1 = sidePoint(i, side, 0, 1), out0 = sidePoint(i, side, 0, 0);
      const at = plan.stair.type === "along" ? stair.pos(0.5, 1) : stair.pos(1, 0.5);
      text(X(at[0]) + (out1[0] - out0[0]) * 4, Y(at[1]) + (out1[1] - out0[1]) * 4, "STAIR UP", "d",
        side === "right" || side === "left" ? -90 : 0);
    }
    const yb = Y(maxZ) + 8, xl = X(minX) - 7;
    for (let a = 0; a < bl; a++) if (bl > 1) dimH(X(xs[a]), X(xs[a + 1]), yb, mm(L / bl));
    dimH(X(-L / 2), X(L / 2), yb + (bl > 1 ? 5 : 0), mm(L));
    for (let a = 0; a < bw; a++) if (bw > 1) dimV(Y(zs[a]), Y(zs[a + 1]), xl, mm(W / bw));
    dimV(Y(-W / 2), Y(W / 2), xl - (bw > 1 ? 5 : 0), mm(W));
    text(X(0), yb + (bl > 1 ? 10 : 5), "FRONT", "d");
  }

  /* ---------- Elevations ---------- */
  // u(x, z) is the horizontal position in the view; `near` is the side facing the viewer.
  function elevation(cell, title, u, uMin, uMax, size, posts, near, far) {
    const [cx, cy, cw, ch] = cell;
    const ox = cx + 12 + (cw - 12 - (uMax - uMin) * k) / 2 - uMin * k, ground = cy + ch - 10;
    const X = (v) => ox + v * k, Y = (y) => ground - y * k;
    text(cx + cw / 2, cy + 3, title, "h");
    line(cx + 6, ground, cx + cw - 2, ground, "ground");
    const c = DRAWING.columnWidth;
    posts.forEach((v) => rect(X(v - c / 2), Y(i.height), c * k, i.height * k, "column"));
    rect(X(-size / 2), Y(i.height + d), size * k, d * k, "member");
    rect(X(-size / 2), Y(top), size * k, (top - i.height - d) * k, "member");
    const side = plan.open.indexOf(near) !== -1 ? near : plan.open.indexOf(far) !== -1 ? far : null;
    plan.rail.filter((r) => r.side === side).forEach((r) => {
      const a = u(...sidePoint(i, r.side, r.from, 0)), b = u(...sidePoint(i, r.side, r.to, 0));
      const from = Math.min(a, b), len = Math.abs(b - a);
      line(X(from), Y(high), X(from + len), Y(high), "rail");
      line(X(from), Y(top + 0.1), X(from + len), Y(top + 0.1), "thin");
      const n = parts(len, 1.3);
      for (let t = 0; t <= n; t++) line(X(from + len * t / n), Y(top), X(from + len * t / n), Y(high), "stair");
      const step = Math.max(0.12, 1.2 / k), bars = parts(len, step);
      for (let t = 1; t < bars; t++) line(X(from + len * t / bars), Y(top + 0.1), X(from + len * t / bars), Y(high), "thin");
    });
    if (stair) {
      const h = (p) => u(p[0], p[1]);
      [0, 1].forEach((w) => {
        const a = h(stair.pos(0, w)), b = h(stair.pos(1, w));
        line(X(a), Y(top), X(b), Y(0), "stair");
        line(X(a), Y(top + 1), X(b), Y(1), "rail");
        line(X(b), Y(0), X(b), Y(1), "stair");
      });
      const steps = Math.ceil(top / DRAWING.rise);
      for (let t = 1; t < steps; t++) {
        const a = h(stair.pos(t / steps, 0)), b = h(stair.pos(t / steps, 1)), y = Y(top * (1 - t / steps));
        line(X(Math.min(a, b)) - 0.7, y, X(Math.max(a, b)) + 0.7, y, "stair");
      }
      if (stair.landing) {
        const v = stair.landing.map(h);
        line(X(Math.min(...v)), Y(top), X(Math.max(...v)), Y(top), "stair");
      }
    }
    dimH(X(-size / 2), X(size / 2), ground + 6, mm(size));
    const xl = X(uMin) - 5;
    dimV(Y(i.height), Y(0), xl, mm(i.height));
    dimV(Y(top), Y(0), xl - 5, "floor " + mm(top));
  }
  elevation(C.front, "FRONT VIEW", (x) => x, minX, maxX, L, xs, "front", "back");
  elevation(C.side, "RIGHT SIDE VIEW", (x, z) => -z, -maxZ, -minZ, W, zs.map((z) => -z), "right", "left");

  /* ---------- Material list and title block ---------- */
  line(236, 6, 236, 176, "frame");
  text(240, 12, "MATERIAL LIST", "l h-left");
  let y = 20;
  const item = (name, detail) => { text(240, y, name, "l b"); text(240, y + 4, detail, "l"); y += 11; };
  const m = (v) => v.toFixed(1) + " m";
  list.rows.forEach((r) => item(r.item, `${r.profile} · ${r.qty} pcs · ${m(r.metres)}`));
  item("Floor surface", `${list.deckM2.toFixed(1)} m²`);
  if (list.handrailM) item("Handrail", m(list.handrailM));
  text(240, y + 3, `Main steel approx. ${Math.round(list.steelKg)} kg`, "l b");
  ["Sample profiles, not sized.", "Excludes plates, bolts", "and bracing."].forEach((s, n) => text(240, y + 9 + n * 4, s, "l"));

  rect(6, 6, 285, 198, "frame");
  line(6, 176, 291, 176, "frame");
  text(10, 185, "Mezzanine floor – indicative layout", "l title");
  text(10, 192, `Area ${(L * W).toFixed(1)} m² · ${info.load}`, "l");
  text(10, 197, `Floor surface: ${info.decking}`, "l");
  text(10, 202, "NOT FOR CONSTRUCTION. Sizes, grid and fixings must be confirmed by a structural engineer.", "l b");
  text(214, 185, `Scale 1:${N} on A4`, "l b");
  text(214, 192, `Dimensions in mm · handrail ${mm(DRAWING.railHeight)} high`, "l");
  text(214, 197, `Date ${info.date}`, "l");

  return { scale: N, svg: out.join("") };
}

if (typeof module !== "undefined") module.exports = { DRAWING, buildSheet, sidePoint, stairShape };
