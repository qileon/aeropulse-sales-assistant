// Generates js/data.js with synthetic customers, aircraft and purchases.
// Run: node scripts/generate_data.js
const fs = require("fs");
const path = require("path");

const TODAY = "2026-11-01";
const HISTORY_START = new Date("2006-11-01").getTime();
const END = new Date(TODAY).getTime();
const YEAR = 365.25 * 24 * 60 * 60 * 1000;

// Small seeded generator so every run produces the same data.
let seed = 452;
function random() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (list) => list[Math.floor(random() * list.length)];
const between = (min, max) => min + random() * (max - min);
const isoDate = (ms) => new Date(ms).toISOString().slice(0, 10);

const aircraft = [
  // Specifications and prices are rounded, approximate figures for this demo.
  ["Cessna 172S Skyhawk", "Flight school", 1, "prop", 4, 640, 124, 500000, "A widely used single-engine trainer for first flying hours."],
  ["Diamond DA42", "Flight school", 2, "prop", 4, 1200, 170, 1000000, "A twin-engine aircraft for multi-engine and instrument training."],
  ["Beechcraft King Air 350", "Flight school", 3, "turboprop", 9, 1800, 310, 8000000, "A twin turboprop for advanced multi-crew training."],
  ["Cessna 182T Skylane", "Private owner", 1, "prop", 4, 915, 145, 600000, "A roomy single-engine aircraft for personal trips."],
  ["Cirrus SR22", "Private owner", 2, "prop", 5, 1000, 180, 900000, "A fast piston aircraft with a whole-airframe parachute."],
  ["Pilatus PC-12", "Private owner", 3, "turboprop", 9, 1800, 280, 5000000, "A single-engine turboprop with a large pressurized cabin."],
  ["Cessna Citation CJ3", "Corporate", 1, "jet", 7, 2000, 415, 9000000, "A light jet for frequent regional business trips."],
  ["Bombardier Challenger 300", "Corporate", 2, "jet", 9, 3100, 459, 22000000, "A super-midsize jet with coast-to-coast range."],
  ["Gulfstream G550", "Corporate", 3, "jet", 16, 6750, 488, 60000000, "A long-range jet for international travel."],
  ["ATR 72-500", "Airline", 1, "turboprop", 70, 825, 275, 22000000, "A regional turboprop for short, busy routes."],
  ["Boeing 737-800", "Airline", 2, "jet", 175, 2900, 453, 100000000, "A narrow-body airliner for short and medium routes."],
  ["Airbus A321-200", "Airline", 3, "jet", 190, 3200, 450, 115000000, "A larger narrow-body airliner for high-demand routes."],
].map(([model, segment, classRank, kind, seats, rangeNm, cruiseKts, priceUsd, description], i) => ({
  id: i + 1, model, segment, classRank, kind, seats, rangeNm, cruiseKts, priceUsd, description,
  image: `images/${model.toLowerCase().replace(/[^a-z0-9-]+/g, "-")}.jpg`,
}));

const segments = {
  "Private owner": { share: 0.4, cycle: 7 },
  "Flight school": { share: 0.2, cycle: 5 },
  Corporate: { share: 0.2, cycle: 5 },
  Airline: { share: 0.2, cycle: 6 },
};

const firstNames = ["Sarah", "Daniel", "Maria", "James", "Lena", "Omar", "Nora", "Victor", "Emily", "Thomas", "Clara", "Lucas", "Anna", "Oliver", "Julia", "Martin"];
const lastNames = ["Carter", "Novak", "Rossi", "Berg", "Haddad", "Lindqvist", "Morgan", "Tan", "Weber", "Keller", "Fischer", "Hughes", "Moreau", "Larsen", "Bennett", "Santos"];
const nameParts = ["Blue Ridge", "Horizon", "Northgate", "Silver Coast", "Summit", "Clearwater", "Redwood", "Lakeside", "Ironbridge", "Westfield", "Crestline", "Harbor", "Stonegate", "Alpine", "Meridian", "Oakline"];
const suffixes = {
  "Flight school": ["Flight Academy", "Flying School", "Aviation Academy"],
  Corporate: ["Holdings", "Industries", "Group", "Energy"],
  Airline: ["Airways", "Airlines", "Air"],
};
const cities = ["Munich", "Vienna", "Milan", "Dubai", "Athens", "Zurich", "London", "Madrid", "Geneva", "Lisbon"];

const usedNames = new Set();
function uniqueName(segment) {
  for (;;) {
    const name = segment === "Private owner"
      ? `${pick(firstNames)} ${pick(lastNames)}`
      : `${pick(nameParts)} ${pick(suffixes[segment])}`;
    if (!usedNames.has(name)) {
      usedNames.add(name);
      return name;
    }
  }
}

function pickSegment() {
  let roll = random();
  for (const [segment, { share }] of Object.entries(segments)) {
    roll -= share;
    if (roll <= 0) return segment;
  }
  return "Corporate";
}

const customers = [];
const purchases = [];

function addPurchase(customerId, segment, rank, ms) {
  const options = aircraft.filter((a) => a.segment === segment);
  const model = options.find((a) => a.classRank === Math.min(rank, 3));
  purchases.push({
    id: purchases.length + 1,
    customerId,
    aircraftId: model.id,
    date: isoDate(ms),
    priceUsd: Math.round((model.priceUsd * between(0.92, 1.02)) / 1000) * 1000,
  });
}

for (let id = 1; id <= 200; id++) {
  const segment = pickSegment();
  customers.push({
    id,
    name: uniqueName(segment),
    segment,
    city: pick(cities),
    phone: `555-01${String(id % 100).padStart(2, "0")}`,
  });

  const roll = random();
  if (roll < 0.1) continue; // Lead: no purchases.

  const startRank = pick([1, 1, 2]);
  if (roll < 0.35) {
    // Single purchase: their own cycle cannot be calculated.
    addPurchase(id, segment, startRank, between(END - 9 * YEAR, END - 0.5 * YEAR));
    continue;
  }

  // Repeat buyer with a personal rhythm; some stop buying and become overdue.
  const cycle = segments[segment].cycle + between(-2, 2);
  const lapsedYears = roll > 0.9 ? cycle * between(0.6, 1.2) : 0;
  const stop = END - lapsedYears * YEAR;
  let date = HISTORY_START + between(0, cycle) * YEAR;
  let rank = startRank;
  while (date < stop) {
    addPurchase(id, segment, rank, date);
    date += (cycle + between(-0.4, 0.4)) * YEAR;
    if (random() < 0.6) rank++;
  }
}

const output = `// Generated by scripts/generate_data.js. All data is synthetic.
const DATA = ${JSON.stringify({ today: TODAY, aircraft, customers, purchases }, null, 1)};

if (typeof module !== "undefined") module.exports = DATA;
`;
fs.writeFileSync(path.join(__dirname, "..", "js", "data.js"), output, "utf8");
console.log(`${customers.length} customers, ${purchases.length} purchases, ${aircraft.length} aircraft`);
