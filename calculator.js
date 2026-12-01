(function () {
  // Where quote requests are sent. Set QUOTE_ENDPOINT to a URL that accepts a JSON POST
  // (e.g. a form service or the site's backend). If empty, falls back to opening an email.
  var QUOTE_ENDPOINT = "";
  var QUOTE_EMAIL = "sales@example.com";

  var form = document.getElementById("calc-form");
  var out = document.getElementById("output");
  var errBox = document.getElementById("errors");
  var fmt = new Intl.NumberFormat(PRICING.locale, { style: "currency", currency: PRICING.currency, maximumFractionDigits: 0 });
  var fmt2 = new Intl.NumberFormat(PRICING.locale, { style: "currency", currency: PRICING.currency });
  var last = null;

  function fill(select, obj) {
    Object.keys(obj).forEach(function (k, idx) {
      var o = document.createElement("option");
      o.value = k; o.textContent = obj[k].label;
      if (idx === 1 || Object.keys(obj).length === 1) o.selected = true;
      select.appendChild(o);
    });
  }
  fill(form.load, PRICING.loadClasses);
  fill(form.decking, PRICING.decking);
  form.decking.selectedIndex = 0;

  function read() { return readForm(form); }

  function el(tag, text, cls) {
    var e = document.createElement(tag);
    e.textContent = text; if (cls) e.className = cls; return e;
  }

  function render() {
    var input = read();
    var a = input.length * input.width;
    document.getElementById("area").textContent = isFinite(a) ? (Math.round(a * 100) / 100) : "–";
    var r = calculatePrice(input);
    last = null;
    document.getElementById("bar-price").textContent = r.ok ? fmt.format(r.low) + " – " + fmt.format(r.high) : r.errors[0];
    document.getElementById("bar-price").classList.toggle("errors", !r.ok);
    document.getElementById("bar-quote").disabled = !r.ok;
    if (!r.ok) {
      out.hidden = true; errBox.hidden = false;
      errBox.replaceChildren.apply(errBox, r.errors.map(function (e) { return el("p", e); }));
      return;
    }
    last = { input: input, result: r };
    errBox.hidden = true; out.hidden = false;
    document.getElementById("range").textContent = fmt.format(r.low) + " – " + fmt.format(r.high);
    document.getElementById("subtotal").textContent = fmt.format(r.subtotal);
    document.getElementById("vat").textContent = fmt.format(r.vat);
    document.getElementById("total").textContent = fmt.format(r.total);
    var t = document.getElementById("breakdown");
    t.replaceChildren.apply(t, r.lines.map(function (l) {
      var tr = document.createElement("tr");
      tr.appendChild(el("td", l.label)); tr.appendChild(el("td", fmt2.format(l.amount), "amt"));
      return tr;
    }));
  }

  form.addEventListener("input", render);
  form.addEventListener("submit", function (e) { e.preventDefault(); });
  render();

  // ---- Quote request ----
  var dlg = document.getElementById("quote-dialog");
  var qf = document.getElementById("quote-form");
  var status = document.getElementById("quote-status");
  document.getElementById("quote-btn").addEventListener("click", function () { status.textContent = ""; dlg.showModal(); });
  document.getElementById("bar-quote").addEventListener("click", function () { document.getElementById("quote-btn").click(); });
  document.getElementById("quote-cancel").addEventListener("click", function () { dlg.close(); });

  qf.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!last) return;
    if (!qf.reportValidity()) return;
    var d = new FormData(qf);
    var payload = {
      name: d.get("name"), email: d.get("email"), phone: d.get("phone"), notes: d.get("notes"),
      specification: last.input, estimate: { low: last.result.low, high: last.result.high, subtotal: last.result.subtotal, total: last.result.total },
    };
    if (QUOTE_ENDPOINT) {
      status.textContent = "Sending…";
      fetch(QUOTE_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
        .then(function (res) { if (!res.ok) throw new Error(); status.textContent = "Thank you – we'll be in touch shortly."; qf.reset(); })
        .catch(function () { status.textContent = "Sorry, something went wrong. Please try again or call us."; });
    } else {
      var body = "Name: " + payload.name + "\nEmail: " + payload.email + "\nPhone: " + payload.phone +
        "\n\nSpecification: " + JSON.stringify(payload.specification, null, 2) +
        "\nEstimate: " + fmt.format(last.result.low) + " – " + fmt.format(last.result.high) + " ex VAT\n\nNotes: " + payload.notes;
      location.href = "mailto:" + QUOTE_EMAIL + "?subject=" + encodeURIComponent("Mezzanine quote request") + "&body=" + encodeURIComponent(body);
    }
  });
})();
