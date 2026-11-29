/* Simple rotatable 3D preview (SVG, no libraries). Illustrative only: the column
 * spacing and member layout are NOT an engineering design. */
(function () {
  var JOIST = MATERIALS.secondarySpacing;
  var form = document.getElementById("calc-form");
  var svg = document.getElementById("preview");
  var NS = "http://www.w3.org/2000/svg";
  var yaw = -0.6, pitch = 0.45, W = 800, H = 420;

  function steps(len, max) {
    var n = Math.max(1, Math.ceil(len / max - 1e-9)), a = [];
    for (var i = 0; i <= n; i++) a.push(len * i / n);
    return a;
  }

  // x = length, y = width, z = up. Returns the list of shapes to draw.
  function model(L, Wd, h, open, stair, maxBay) {
    var s = [], xs = steps(L, maxBay), ys = steps(Wd, maxBay);
    function line(a, b, cls) { s.push({ pts: [a, b], cls: cls }); }
    s.push({ pts: [[0, 0, 0], [L, 0, 0], [L, Wd, 0], [0, Wd, 0]], cls: "ground", closed: true });
    xs.forEach(function (x) { ys.forEach(function (y) { line([x, y, 0], [x, y, h], "column"); }); });
    ys.forEach(function (y) { line([0, y, h], [L, y, h], "beam"); });
    steps(L, JOIST).forEach(function (x) { line([x, 0, h], [x, Wd, h], "joist"); });
    var top = h + 0.1;
    s.push({ pts: [[0, 0, top], [L, 0, top], [L, Wd, top], [0, Wd, top]], cls: "deck", closed: true });

    // Same rule as the price: open sides are taken longest first.
    var sides = [
      { a: [0, 0], b: [L, 0], len: L, front: true }, { a: [L, Wd], b: [0, Wd], len: L },
      { a: [L, 0], b: [L, Wd], len: Wd }, { a: [0, Wd], b: [0, 0], len: Wd },
    ].sort(function (p, q) { return q.len - p.len; }).slice(0, open);
    var sw = Math.min(0.9, L / 2), sx = L / 2 - sw / 2;   // stair on the front edge

    function rail(a, b) {
      var len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      [0.55, 1.1].forEach(function (z) { line([a[0], a[1], top + z], [b[0], b[1], top + z], "rail"); });
      steps(len, 1.5).forEach(function (d) {
        var x = a[0] + (b[0] - a[0]) * d / len, y = a[1] + (b[1] - a[1]) * d / len;
        line([x, y, top], [x, y, top + 1.1], "rail");
      });
    }
    sides.forEach(function (sd) {
      if (stair && sd.front) { rail([0, 0], [sx, 0]); rail([sx + sw, 0], [L, 0]); }
      else rail(sd.a, sd.b);
    });
    if (stair) {
      var run = top * 1.3, n = Math.ceil(top / 0.2);
      [sx, sx + sw].forEach(function (x) { line([x, -run, 0], [x, 0, top], "stair"); });
      for (var i = 1; i < n; i++) {
        var y = -run + run * i / n, z = top * i / n;
        line([sx, y, z], [sx + sw, y, z], "stair");
      }
    }
    return s;
  }

  function draw(shapes) {
    var cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    var flat = shapes.map(function (sh) {
      return sh.pts.map(function (p) {
        var rx = p[0] * cy - p[1] * sy, ry = p[0] * sy + p[1] * cy;
        return [rx, -(p[2] * cp + ry * sp)];
      });
    });
    var all = [].concat.apply([], flat);
    var xs = all.map(function (p) { return p[0]; }), ys = all.map(function (p) { return p[1]; });
    var minX = Math.min.apply(null, xs), maxX = Math.max.apply(null, xs);
    var minY = Math.min.apply(null, ys), maxY = Math.max.apply(null, ys);
    var k = Math.min((W - 40) / (maxX - minX), (H - 40) / (maxY - minY));
    svg.replaceChildren.apply(svg, shapes.map(function (sh, i) {
      var el = document.createElementNS(NS, sh.closed ? "polygon" : "polyline");
      el.setAttribute("class", sh.cls);
      el.setAttribute("points", flat[i].map(function (p) {
        return (W / 2 + (p[0] - (minX + maxX) / 2) * k).toFixed(1) + "," +
               (H / 2 + (p[1] - (minY + maxY) / 2) * k).toFixed(1);
      }).join(" "));
      return el;
    }));
  }

  var shapes = [];
  function update() {
    var f = form.elements, lim = PRICING.limits;
    var L = parseFloat(f.namedItem("length").value), Wd = parseFloat(f.namedItem("width").value);
    var h = parseFloat(f.namedItem("height").value);
    var ok = L >= lim.minDim && L <= lim.maxDim && Wd >= lim.minDim && Wd <= lim.maxDim &&
             h >= lim.minHeight && h <= lim.maxHeight;
    var bay = parseFloat(f.namedItem("maxSpacing").value), sl = MATERIALS.spacingLimits;
    ok = ok && bay >= sl.min && bay <= sl.max;
    svg.style.opacity = ok ? 1 : 0.3;   // keep the last valid drawing, faded
    if (!ok) return;
    shapes = model(L, Wd, h, parseInt(f.openSides.value, 10), f.staircase.value === "straight", bay);
    draw(shapes);
  }

  var drag = null;
  svg.addEventListener("pointerdown", function (e) { drag = [e.clientX, e.clientY]; svg.setPointerCapture(e.pointerId); });
  svg.addEventListener("pointerup", function () { drag = null; });
  svg.addEventListener("pointercancel", function () { drag = null; });
  function turn(dx, dy) {
    yaw += dx; pitch = Math.min(1.4, Math.max(0.1, pitch + dy));
    draw(shapes);
  }
  svg.addEventListener("pointermove", function (e) {
    if (!drag) return;
    turn((e.clientX - drag[0]) * 0.01, (e.clientY - drag[1]) * 0.008);
    drag = [e.clientX, e.clientY];
  });
  svg.addEventListener("keydown", function (e) {
    var d = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key];
    if (d) { e.preventDefault(); turn(d[0], d[1]); }
  });
  form.addEventListener("input", update);
  update();
})();
