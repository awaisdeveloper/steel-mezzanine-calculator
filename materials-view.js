(function () {
  var form = document.getElementById("calc-form");
  var box = document.getElementById("materials");
  var n = function (v, d) { return v.toLocaleString("en-GB", { maximumFractionDigits: d }); };

  function row(cells, tag) {
    var tr = document.createElement("tr");
    cells.forEach(function (c) {
      var td = document.createElement(tag || "td"); td.textContent = c; tr.appendChild(td);
    });
    return tr;
  }

  function render() {
    var f = form.elements;
    var val = function (name) { return parseFloat(f.namedItem(name).value); };
    var input = {
      length: val("length"), width: val("width"), height: val("height"), maxSpacing: val("maxSpacing"),
      load: f.load.value, openSides: parseInt(f.openSides.value, 10), staircase: f.staircase.value,
    };
    // Use the same dimension limits as the price.
    var valid = calculatePrice(Object.assign({ decking: f.decking.value }, input)).ok;
    var t = valid ? takeOff(input) : null;
    box.querySelector(".content").hidden = !t;
    box.querySelector(".invalid").hidden = !!t;
    if (!t) return;
    box.querySelector(".summary").textContent =
      t.columns + " columns · grid " + n(t.spacingL, 2) + " × " + n(t.spacingW, 2) + " m · main steel " + n(t.steelKg, 0) + " kg";
    var body = t.rows.map(function (r) {
      return row([r.item, r.profile, n(r.qty, 0), n(r.metres, 1) + " m", n(r.kg, 0) + " kg"]);
    });
    body.push(row(["Floor surface", f.decking.options[f.decking.selectedIndex].text, "", n(t.deckM2, 1) + " m²", "–"]));
    if (t.handrailM) body.push(row(["Handrail", "", "", n(t.handrailM, 1) + " m", "–"]));
    box.querySelector("tbody").replaceChildren.apply(box.querySelector("tbody"), body);
  }

  form.addEventListener("input", render);
  render();
})();
