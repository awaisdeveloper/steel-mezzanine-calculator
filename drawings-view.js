(function () {
  var form = document.getElementById("calc-form");
  var sheet = document.getElementById("sheet");
  var button = document.getElementById("pdf-btn");
  var invalid = document.getElementById("sheet-invalid");

  function render() {
    var i = readForm(form), plan = planLayout(i);
    var list = calculatePrice(i).ok ? takeOff(i, plan) : null;
    // SVG elements have no "hidden" property, so toggle the attribute.
    sheet.toggleAttribute("hidden", !list);
    invalid.hidden = !!list;
    button.disabled = !list;
    if (!list) return;
    var f = form.elements, label = function (s) { return s.options[s.selectedIndex].text; };
    sheet.innerHTML = buildSheet(i, plan, list, {
      load: label(f.load), decking: label(f.decking), date: new Date().toLocaleDateString("en-GB"),
    }).svg;
  }

  form.addEventListener("input", render);
  // In the print dialog the customer chooses "Save as PDF".
  button.addEventListener("click", function () { window.print(); });
  render();
})();
