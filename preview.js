/* 3D preview (three.js). Illustrative only: not an engineering or fabrication drawing.
 * Units are metres. x = length, z = width, y = up. */
(function () {
  var form = document.getElementById("calc-form");
  var box = document.getElementById("preview");
  var message = box.querySelector(".message");
  function fail(text) { message.textContent = text; message.hidden = false; }
  if (!window.THREE || !THREE.OrbitControls) return fail("The 3D preview could not be loaded. Check your connection.");

  var renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true }); }
  catch (e) { return fail("This browser cannot show 3D graphics."); }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  box.appendChild(renderer.domElement);

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0xeef1f5);
  var camera = new THREE.PerspectiveCamera(35, 2, 0.1, 500);
  var controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.maxPolarAngle = Math.PI / 2 - 0.02;

  scene.add(new THREE.HemisphereLight(0xffffff, 0x6b7280, 0.55));
  var sun = new THREE.DirectionalLight(0xffffff, 0.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  scene.add(sun, sun.target);

  function mat(color, extra) {
    return new THREE.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.55, metalness: 0.25 }, extra));
  }
  var M = {
    steel: mat(0x8c2f24), plate: mat(0x4d1c17), rail: mat(0x59606a), stringer: mat(0xa83a22),
    tread: mat(0x9aa3ae), gate: mat(0xf2b705), timber: mat(0xd9b98a, { metalness: 0 }),
    wall: mat(0xaeb8c6, { transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }),
    person: mat(0x7c8795, { metalness: 0 }), floor: mat(0xc9ced6, { metalness: 0, roughness: 1 }),
    chipboard: mat(0xa88a5e, { metalness: 0 }), plywood: mat(0xbf9d68, { metalness: 0 }), chequer: mat(0x7d8793, { metalness: 0.5 }),
  };
  // Section sizes in mm: depth, flange width, web, flange. Nominal, to be verified.
  var SECTIONS = {
    IPE200: [200, 100, 5.6, 8.5], IPE240: [240, 120, 6.2, 9.8], IPE270: [270, 135, 6.6, 10.2], HEB240: [240, 240, 10, 17],
  };

  var model;
  function add(geometry, material, x, y, z) {
    var m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    model.add(m);
    return m;
  }
  function block(w, h, d, material, x, y, z) { return add(new THREE.BoxGeometry(w, h, d), material, x, y, z); }
  /** Round or square bar from point a to point b. */
  function bar(a, b, radius, material) {
    var from = new THREE.Vector3().fromArray(a), dir = new THREE.Vector3().fromArray(b).sub(from);
    var m = add(new THREE.CylinderGeometry(radius, radius, dir.length(), 10), material, 0, 0, 0);
    m.position.copy(from).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  }
  /** Solid I/H section, extruded along +z and centred on its own axis. */
  function iGeometry(name, length) {
    var s = SECTIONS[name].map(function (v) { return v / 1000; });
    var h = s[0] / 2, b = s[1] / 2, w = s[2] / 2, f = s[3];
    var shape = new THREE.Shape([[-b, -h], [b, -h], [b, -h + f], [w, -h + f], [w, h - f], [b, h - f],
      [b, h], [-b, h], [-b, h - f], [-w, h - f], [-w, -h + f], [-b, -h + f]]
      .map(function (p) { return new THREE.Vector2(p[0], p[1]); }));
    return new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false }).translate(0, 0, -length / 2);
  }
  function grid(len, count) {
    var a = [];
    for (var i = 0; i <= count; i++) a.push(-len / 2 + len * i / count);
    return a;
  }

  function build(i) {
    if (model) {
      scene.remove(model);
      model.traverse(function (o) { if (o.geometry) o.geometry.dispose(); });
    }
    model = new THREE.Group(); scene.add(model);
    var plan = planLayout(i), st = plan.stair;
    var L = i.length, W = i.width, H = i.height, P = MATERIALS.presets[i.load], J = MATERIALS.joist;
    var xs = grid(L, parts(L, i.maxSpacing)), zs = grid(W, parts(W, i.maxSpacing));
    var d = SECTIONS[P.beam][0] / 1000;
    var steelTop = H + d, top = steelTop + 0.04;
    var bounds = new THREE.Box3(new THREE.Vector3(-L / 2, 0, -W / 2), new THREE.Vector3(L / 2, top + 1.1, W / 2));

    var ground = add(new THREE.PlaneGeometry(L + 12, W + 12), M.floor, 0, -0.012, 0);
    ground.rotation.x = -Math.PI / 2; ground.castShadow = false;
    var cells = Math.ceil(Math.max(L, W)) + 12;
    var lines = new THREE.GridHelper(cells, cells, 0xaab1bc, 0xb9bfc9);
    lines.position.y = -0.006; model.add(lines);

    var column = iGeometry(P.column, H).rotateX(-Math.PI / 2);
    xs.forEach(function (x) {
      zs.forEach(function (z) {
        add(column.clone(), M.steel, x, H / 2, z);
        block(0.28, 0.02, 0.28, M.plate, x, 0.01, z);
        block(0.2, 0.015, 0.2, M.plate, x, H, z);
      });
    });
    // Main beams along the length, cross beams across the width.
    for (var a = 0; a < xs.length - 1; a++) {
      var span = xs[a + 1] - xs[a], main = iGeometry(P.beam, span).rotateY(Math.PI / 2);
      zs.forEach(function (z) { add(main.clone(), M.steel, xs[a] + span / 2, H + d / 2, z); });
    }
    var joists = grid(L, parts(L, MATERIALS.joistSpacing));
    for (var b = 0; b < zs.length - 1; b++) {
      var wide = zs[b + 1] - zs[b], mid = zs[b] + wide / 2, cross = iGeometry(P.beam, wide);
      xs.forEach(function (x) { add(cross.clone(), M.steel, x, H + d / 2, mid); });
      joists.forEach(function (x) { block(J.width, J.depth, wide, M.timber, x, steelTop - J.depth / 2 + 0.01, mid); });
    }
    if (document.getElementById("show-deck").checked) block(L, 0.03, W, M[i.decking], 0, steelTop + 0.025, 0);

    // Side frames: s runs from the left corner seen from outside; out points away.
    var FRAME = {
      front: { o: [-L / 2, W / 2], u: [1, 0], n: [0, 1] }, right: { o: [L / 2, W / 2], u: [0, -1], n: [1, 0] },
      back: { o: [L / 2, -W / 2], u: [-1, 0], n: [0, -1] }, left: { o: [-L / 2, -W / 2], u: [0, 1], n: [-1, 0] },
    };
    function at(side, s, out, y) {
      var f = FRAME[side];
      return [f.o[0] + f.u[0] * s + f.n[0] * out, y, f.o[1] + f.u[1] * s + f.n[1] * out];
    }
    /** Vertical-bar handrail between two points at the same level. */
    function rail(p, q) {
      var dx = q[0] - p[0], dz = q[2] - p[2], len = Math.hypot(dx, dz), y = p[1];
      function pt(t, h) { return [p[0] + dx * t, y + h, p[2] + dz * t]; }
      function flat(h, height, depth) {
        var m = block(len, height, depth, M.rail, p[0] + dx / 2, y + h, p[2] + dz / 2);
        m.rotation.y = -Math.atan2(dz, dx);
      }
      var posts = parts(len, 1.3);
      for (var k = 0; k <= posts; k++) bar(pt(k / posts, -0.22), pt(k / posts, 1.1), 0.028, M.rail);
      var bars = parts(len, 0.12);
      for (var j = 1; j < bars; j++) bar(pt(j / bars, 0.1), pt(j / bars, 0.98), 0.008, M.rail);
      bar(pt(0, 1.1), pt(1, 1.1), 0.028, M.rail);
      flat(0.98, 0.035, 0.02); flat(0.1, 0.035, 0.02);
      flat(-0.11, 0.2, 0.012);   // fascia plate the posts are fixed to
    }
    plan.rail.forEach(function (r) { rail(at(r.side, r.from, 0.02, top), at(r.side, r.to, 0.02, top)); });

    SIDES.forEach(function (side) {
      if (plan.open.indexOf(side) !== -1) return;
      var len = plan.lengthOf(side), p = at(side, len / 2, 0.16, 0);
      var panel = add(new THREE.PlaneGeometry(len, top + 1.4), M.wall, p[0], (top + 1.4) / 2, p[2]);
      panel.rotation.y = -Math.atan2(FRAME[side].u[1], FRAME[side].u[0]);
      panel.castShadow = false;
    });

    if (st) {
      var side = st.side, sw = STAIR.width, run = st.run, count = Math.ceil(top / 0.19);
      var along = st.type === "along";
      // Flight described by its top point (s, out) and its direction on plan.
      var dir = st.reverse ? -1 : 1;
      var start = st.reverse ? st.openFrom : st.openTo;
      // pos(t, w): t = 0 at the top to 1 at the bottom, w = 0..1 across the flight.
      var pos = along
        ? function (t, w, y) { return at(side, start + dir * run * t, 0.05 + sw * w, y); }
        : function (t, w, y) { return at(side, st.openFrom + sw * w, run * t, y); };
      [0, 1].forEach(function (w) {
        var p = pos(0, w, top), q = pos(1, w, 0);
        var length = new THREE.Vector3().fromArray(q).distanceTo(new THREE.Vector3().fromArray(p));
        var stringer = block(0.06, 0.18, length, M.stringer, (p[0] + q[0]) / 2, top / 2, (p[2] + q[2]) / 2);
        stringer.lookAt(q[0], q[1], q[2]);
        [0, 0.5, 1].forEach(function (t) { bar(pos(t, w, top * (1 - t)), pos(t, w, top * (1 - t) + 1), 0.022, M.rail); });
        bar(pos(0, w, top + 1), pos(1, w, 1), 0.028, M.rail);
        bounds.expandByPoint(new THREE.Vector3().fromArray(q));
      });
      for (var t = 1; t < count; t++) {
        var c = pos(t / count, 0.5, top * (1 - t / count)), e = pos(t / count, 1, 0), s0 = pos(t / count, 0, 0);
        var tread = block(sw - 0.06, 0.035, 0.26, M.tread, c[0], c[1], c[2]);
        tread.rotation.y = -Math.atan2(e[2] - s0[2], e[0] - s0[0]);
      }
      if (along) {
        var l0 = st.openFrom, l1 = st.openTo, far = st.reverse ? l1 : l0;
        var c0 = at(side, l0, 0, 0), c1 = at(side, l1, sw + 0.05, 0);
        block(Math.abs(c1[0] - c0[0]), 0.05, Math.abs(c1[2] - c0[2]), M.tread, (c0[0] + c1[0]) / 2, top - 0.025, (c0[2] + c1[2]) / 2);
        rail(at(side, l0, sw + 0.05, top), at(side, l1, sw + 0.05, top));
        rail(at(side, far, 0.02, top), at(side, far, sw + 0.05, top));
        bar(at(side, far, sw + 0.05, 0), at(side, far, sw + 0.05, top), 0.05, M.steel);
      }
      if (i.gates > 0) {
        var g = function (s, y) { return at(side, s, 0.02, top + y); };
        [0.5, 1.05].forEach(function (y) { bar(g(st.openFrom, y), g(st.openTo, y), 0.025, M.gate); });
        bar(g(st.openFrom, 0.5), g(st.openTo, 1.05), 0.018, M.gate);
      }
    }
    // 1.75 m figure for scale, outside the first open side.
    var where = plan.open[0] || "front";
    var fp = at(where, plan.lengthOf(where) + 0.5, 0.7, 0), px = fp[0], pz = fp[2];
    add(new THREE.CylinderGeometry(0.16, 0.12, 0.7, 16), M.person, px, 1.15, pz);
    [-0.08, 0.08].forEach(function (dx) { bar([px + dx, 0, pz], [px + dx, 0.8, pz], 0.065, M.person); });
    add(new THREE.SphereGeometry(0.12, 20, 16), M.person, px, 1.63, pz);
    bounds.expandByPoint(new THREE.Vector3(px, 1.75, pz));

    // Framing: what the camera must fit, and shadow coverage.
    bounds.getCenter(centre);
    var extent = bounds.getSize(new THREE.Vector3());
    radius = extent.length() / 2;
    var reach = Math.max(extent.x, extent.z) + 4;
    sun.position.set(reach * 0.5, reach, reach * 0.7);
    var cam = sun.shadow.camera;
    cam.left = cam.bottom = -reach; cam.right = cam.top = reach; cam.far = reach * 4;
    cam.updateProjectionMatrix();
  }

  var centre = new THREE.Vector3(), radius = 5;
  var VIEWS = { "3d": [0.75, 0.5, 1], front: [0, 0.001, 1], side: [1, 0.001, 0], top: [0, 1, 0.001] };
  function frame(direction) {
    var half = THREE.MathUtils.degToRad(camera.fov / 2);
    var fit = Math.min(half, Math.atan(Math.tan(half) * camera.aspect));
    var distance = 0.9 * radius / Math.sin(fit);
    camera.position.copy(direction).normalize().multiplyScalar(distance).add(centre);
    camera.far = distance * 5; camera.updateProjectionMatrix();
    controls.target.copy(centre); controls.update(); render();
  }
  function render() { renderer.render(scene, camera); }
  controls.addEventListener("change", render);

  var size = "";
  function update() {
    var i = readForm(form);
    var ok = calculatePrice(i).ok && takeOff(i, planLayout(i)) !== null;
    renderer.domElement.style.opacity = ok ? 1 : 0.3;   // keep the last valid model, faded
    if (!ok) return;
    build(i);
    var next = [i.length, i.width, i.height, i.staircase, i.stairSide, i.stairPos].join();
    if (next !== size) {   // refit only when the overall size changes
      var dir = size ? camera.position.clone().sub(controls.target) : new THREE.Vector3().fromArray(VIEWS["3d"]);
      size = next; frame(dir);
    } else render();
  }

  new ResizeObserver(function () {
    var w = box.clientWidth, h = box.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (model) frame(camera.position.clone().sub(controls.target));
  }).observe(box);
  document.querySelectorAll("[data-view]").forEach(function (button) {
    button.addEventListener("click", function () { frame(new THREE.Vector3().fromArray(VIEWS[button.dataset.view])); });
  });
  document.getElementById("show-deck").addEventListener("change", update);
  form.addEventListener("input", update);
  update();
})();
