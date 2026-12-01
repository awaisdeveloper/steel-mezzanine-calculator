/**
 * Mezzanine price calculator – pricing rules and calculation.
 * EDIT THE NUMBERS IN `PRICING` TO MATCH THE COMPANY'S REAL RATES.
 * No DOM code here, so it can be unit-tested with Node.
 */
const PRICING = {
  // PLACEHOLDER PRICES IN ISK: invented for the demo, not real or market rates.
  currencySuffix: " kr.",
  vatRate: 0.24,            // set 0 to hide VAT line
  estimateRange: 0.1,       // show "from – to" as ±10%
  minimumPrice: 600000,     // ex-VAT floor for any order
  limits: { minDim: 2, maxDim: 30, minHeight: 2.2, maxHeight: 6 },

  // Steel structure rate per m² by load capacity
  loadClasses: {
    light:  { label: "Light duty – 250 kg/m² (storage, offices)",     perM2: 15000 },
    medium: { label: "Medium duty – 500 kg/m² (racking, light plant)", perM2: 19000 },
    heavy:  { label: "Heavy duty – 750 kg/m² (heavy storage)",         perM2: 25000 },
  },

  // Floor surface per m²
  decking: {
    chipboard: { label: "Chipboard (P5 flooring)", perM2: 3500 },
    plywood:   { label: "Plywood",                 perM2: 5000 },
    chequer:   { label: "Steel chequer plate",     perM2: 10000 },
  },

  // Extra cost per m² when clear height beneath the floor exceeds this (m)
  heightSurcharge: { thresholdM: 3, perExtraMetrePerM2: 2000 },

  handrailPerMetre: 12000,     // applied to open edges only
  staircase:   { straight: 320000, along: 320000, none: 0 },
  safetyGate:  80000,         // each
  installPerM2: 5000,
  delivery:    60000,         // flat
};

if (typeof require !== "undefined") var { planLayout } = require("./layout.js");

function round2(n) { return Math.round(n * 100) / 100; }

/** Whole krónur with dot separators, the same in every browser. */
function formatMoney(n, P = PRICING) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + P.currencySuffix;
}

/**
 * @param {{length:number,width:number,height:number,load:string,decking:string,
 *   walls:object,staircase:string,stairSide:string,stairPos:string,gates:number,installation:boolean}} i
 * @returns {{ok:true, area:number, lines:{label:string,amount:number}[],
 *   subtotal:number, vat:number, total:number, low:number, high:number}
 *   | {ok:false, errors:string[]}}
 */
function calculatePrice(i, P = PRICING) {
  const errors = [];
  const L = P.limits;
  const num = (v) => (typeof v === "number" && isFinite(v) ? v : NaN);
  const length = num(i.length), width = num(i.width), height = num(i.height);

  if (!(length >= L.minDim && length <= L.maxDim))
    errors.push(`Length must be between ${L.minDim} and ${L.maxDim} m.`);
  if (!(width >= L.minDim && width <= L.maxDim))
    errors.push(`Width must be between ${L.minDim} and ${L.maxDim} m.`);
  if (!(height >= L.minHeight && height <= L.maxHeight))
    errors.push(`Height must be between ${L.minHeight} and ${L.maxHeight} m.`);
  if (!P.loadClasses[i.load]) errors.push("Choose a load capacity.");
  if (!P.decking[i.decking]) errors.push("Choose a floor surface.");
  if (errors.length) return { ok: false, errors };
  const layout = planLayout(i);
  if (layout.error) return { ok: false, errors: [layout.error] };

  const area = round2(length * width);
  const lines = [];
  const add = (label, amount) => { if (amount > 0) lines.push({ label, amount: round2(amount) }); };

  add(`Steel structure (${area} m² × ${formatMoney(P.loadClasses[i.load].perM2, P)})`, area * P.loadClasses[i.load].perM2);
  add(`Floor surface – ${P.decking[i.decking].label}`, area * P.decking[i.decking].perM2);

  const extra = Math.max(0, height - P.heightSurcharge.thresholdM);
  add(`Extra height (${round2(extra)} m over ${P.heightSurcharge.thresholdM} m)`,
      extra * P.heightSurcharge.perExtraMetrePerM2 * area);

  add(`Handrail (${round2(layout.railLength)} m open edge)`, layout.railLength * P.handrailPerMetre);

  if (layout.stair) add("Staircase", P.staircase[layout.stair.type]);

  const gates = Math.max(0, Math.floor(i.gates || 0));
  add(`Safety gate × ${gates}`, gates * P.safetyGate);

  if (i.installation) add("Installation", area * P.installPerM2);
  add("Delivery", P.delivery);

  let subtotal = round2(lines.reduce((s, l) => s + l.amount, 0));
  if (subtotal < P.minimumPrice) {
    lines.push({ label: "Minimum order adjustment", amount: round2(P.minimumPrice - subtotal) });
    subtotal = P.minimumPrice;
  }
  const vat = round2(subtotal * P.vatRate);
  const total = round2(subtotal + vat);
  return {
    ok: true, area, lines, subtotal, vat, total,
    low: round2(subtotal * (1 - P.estimateRange)),
    high: round2(subtotal * (1 + P.estimateRange)),
  };
}

if (typeof module !== "undefined") module.exports = { PRICING, calculatePrice, formatMoney };
