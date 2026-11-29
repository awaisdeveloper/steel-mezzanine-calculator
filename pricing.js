/**
 * Mezzanine price calculator – pricing rules and calculation.
 * EDIT THE NUMBERS IN `PRICING` TO MATCH THE COMPANY'S REAL RATES.
 * No DOM code here, so it can be unit-tested with Node.
 */
const PRICING = {
  currency: "GBP",          // ISO code, used by Intl.NumberFormat
  locale: "en-GB",
  vatRate: 0.2,             // set 0 to hide VAT line
  estimateRange: 0.1,       // show "from – to" as ±10%
  minimumPrice: 3500,       // ex-VAT floor for any order
  limits: { minDim: 2, maxDim: 30, minHeight: 2.2, maxHeight: 6 },

  // Steel structure rate per m² by load capacity
  loadClasses: {
    light:  { label: "Light duty – 250 kg/m² (storage, offices)",     perM2: 85  },
    medium: { label: "Medium duty – 500 kg/m² (racking, light plant)", perM2: 110 },
    heavy:  { label: "Heavy duty – 750 kg/m² (heavy storage)",         perM2: 145 },
  },

  // Floor surface per m²
  decking: {
    chipboard: { label: "Chipboard (P5 flooring)", perM2: 18 },
    plywood:   { label: "Plywood",                 perM2: 28 },
    chequer:   { label: "Steel chequer plate",     perM2: 55 },
  },

  // Extra cost per m² when clear height beneath the floor exceeds this (m)
  heightSurcharge: { thresholdM: 3, perExtraMetrePerM2: 12 },

  handrailPerMetre: 65,     // applied to open edges only
  staircase:   { straight: 1800, none: 0 },
  safetyGate:  450,         // each
  installPerM2: 30,
  delivery:    350,         // flat
};

function round2(n) { return Math.round(n * 100) / 100; }

/**
 * @param {{length:number,width:number,height:number,load:string,decking:string,
 *   openSides:number,staircase:string,gates:number,installation:boolean}} i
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

  const area = round2(length * width);
  const lines = [];
  const add = (label, amount) => { if (amount > 0) lines.push({ label, amount: round2(amount) }); };

  add(`Steel structure (${area} m² × ${P.loadClasses[i.load].perM2})`, area * P.loadClasses[i.load].perM2);
  add(`Floor surface – ${P.decking[i.decking].label}`, area * P.decking[i.decking].perM2);

  const extra = Math.max(0, height - P.heightSurcharge.thresholdM);
  add(`Extra height (${round2(extra)} m over ${P.heightSurcharge.thresholdM} m)`,
      extra * P.heightSurcharge.perExtraMetrePerM2 * area);

  // Perimeter of each open side: sides alternate length/width. Open sides taken
  // longest-first is the conservative (higher) estimate.
  const open = Math.min(4, Math.max(0, Math.floor(i.openSides || 0)));
  const sides = [length, length, width, width].sort((a, b) => b - a).slice(0, open);
  const railLen = sides.reduce((s, v) => s + v, 0);
  add(`Handrail (${round2(railLen)} m open edge)`, railLen * P.handrailPerMetre);

  if (i.staircase === "straight") add("Staircase", P.staircase.straight);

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

if (typeof module !== "undefined") module.exports = { PRICING, calculatePrice };
