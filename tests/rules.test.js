// Acceptance tests T1-T7 and T9-T17. Run: node --test tests/rules.test.js
const test = require("node:test");
const assert = require("node:assert");
const Analysis = require("../js/analysis.js");
const Communication = require("../js/communication.js");
const Content = require("../js/content.js");
const DATA = require("../js/data.js");
const Store = require("../js/store.js");
const Results = require("../js/results.js");
const fs = require("node:fs");
const path = require("node:path");

const TODAY = "2026-11-01";
const base = [{ id: 1, name: "A" }, { id: 2, name: "B" }];
const customer = { id: 1, segment: "Corporate" };
const cycles = { Corporate: 5, overall: 6 };
const history = (...dates) => dates.map((date) => ({ customerId: 1, date }));
const run = (purchases) => Analysis.analyze(customer, purchases, cycles, TODAY);

test("T1: bought every 3 years, last 3 years ago: Due, high confidence", () => {
  const result = run(history("2017-11-01", "2020-11-01", "2023-11-01"));
  assert.strictEqual(result.status, "Due");
  assert.strictEqual(result.confidence, "High");
  assert.ok(Math.abs(result.readiness - 1) < 0.01);
});

test("T2: same pattern, last purchase 1 year ago: Not yet", () => {
  const result = run(history("2019-11-01", "2022-11-01", "2025-11-01"));
  assert.strictEqual(result.status, "Not yet");
});

test("T3: one purchase uses the segment cycle with low confidence", () => {
  const result = run(history("2023-11-01"));
  assert.strictEqual(result.cycleYears, 5);
  assert.strictEqual(result.confidence, "Low");
});

test("T4: no purchases means a lead, not a contact", () => {
  assert.strictEqual(run([]), null);
});

test("T5: Due and high-value means a personal visit", () => {
  assert.strictEqual(Communication.suggestAction("Due", true), "Personal visit");
  assert.strictEqual(Communication.suggestAction("Due", false), "Phone call");
});

test("T6: readiness above 1.5 is flagged Overdue", () => {
  const result = run(history("2012-11-01", "2014-11-01", "2016-11-01"));
  assert.ok(result.readiness > 1.5);
  assert.strictEqual(result.overdue, true);
  assert.strictEqual(result.status, "Due");
});

test("T7: recording a purchase lowers readiness", () => {
  const before = run(history("2017-11-01", "2020-11-01", "2023-11-01"));
  const after = run(history("2017-11-01", "2020-11-01", "2023-11-01", TODAY));
  assert.strictEqual(after.readiness, 0);
  assert.ok(after.readiness < before.readiness);
  assert.strictEqual(after.purchaseCount, 4);
});

test("status boundaries match the requirements", () => {
  assert.strictEqual(Analysis.statusFor(0.9), "Due");
  assert.strictEqual(Analysis.statusFor(0.89), "Warming");
  assert.strictEqual(Analysis.statusFor(0.7), "Warming");
  assert.strictEqual(Analysis.statusFor(0.69), "Not yet");
});

test("high-value threshold covers the top 25%", () => {
  const threshold = Communication.highValueThreshold([10, 20, 30, 40, 50, 60, 70, 80]);
  assert.strictEqual(threshold, 70);
});

test("recommends the next class up, or the same class at the top", () => {
  const at = (rank) => DATA.aircraft.find((a) => a.segment === "Corporate" && a.classRank === rank);
  assert.strictEqual(Content.recommendAircraft("Corporate", at(1), DATA.aircraft).id, at(2).id);
  assert.strictEqual(Content.recommendAircraft("Corporate", at(3), DATA.aircraft).id, at(3).id);
});

const dueResult = run(history("2017-11-01", "2020-11-01", "2023-11-01"));
const outcome = (result, date = TODAY) => ({ result, date });

test("T11: Not interested pauses contact for one year", () => {
  const decision = Communication.decide(dueResult, false, outcome("Not interested"), TODAY);
  assert.strictEqual(decision.queue, "Paused");
  assert.strictEqual(decision.action, "No contact");
  assert.strictEqual(decision.until, "2027-11-01");
  const later = Communication.decide(dueResult, false, outcome("Not interested", "2025-01-01"), TODAY);
  assert.strictEqual(later.queue, "Due");
});

test("T12: Interested goes first, even when the prediction says Not yet", () => {
  const notYet = run(history("2019-11-01", "2022-11-01", "2025-11-01"));
  const decision = Communication.decide(notYet, true, outcome("Interested"), TODAY);
  assert.strictEqual(decision.queue, "Interested");
  assert.strictEqual(decision.action, "Personal visit");
});

test("T13: No answer keeps the action and asks to try again", () => {
  const decision = Communication.decide(dueResult, false, outcome("No answer"), TODAY);
  assert.strictEqual(decision.action, "Phone call");
  assert.match(decision.note, /Try again/);
});

test("T14: a purchase on the outcome date replaces the outcome", () => {
  const bought = run(history("2017-11-01", "2020-11-01", TODAY));
  assert.strictEqual(Communication.decide(bought, false, outcome("Not interested"), TODAY).queue, "Not yet");
});

test("T15: work order is Interested, Due, Warming, Not yet, Overdue, Paused", () => {
  const list = [...Communication.QUEUE_ORDER].reverse().map((queue) => ({ decision: { queue }, result: { readiness: 1 } }));
  list.sort(Communication.compareContacts);
  assert.deepStrictEqual(list.map((c) => c.decision.queue), Communication.QUEUE_ORDER);
  const overdue = run(history("2012-11-01", "2014-11-01", "2016-11-01"));
  assert.strictEqual(Communication.decide(overdue, false, null, TODAY).queue, "Overdue");
});

test("T16: high value is judged within each segment", () => {
  const thresholds = Communication.segmentThresholds([
    { segment: "Airline", spend: 100000000 }, { segment: "Airline", spend: 200000000 },
    { segment: "Flight school", spend: 500000 }, { segment: "Flight school", spend: 900000 },
  ]);
  assert.strictEqual(thresholds.Airline, 200000000);
  assert.strictEqual(thresholds["Flight school"], 900000);
});

test("T17: results count contacts, purchases and conversion by action", () => {
  const summary = Results.summarize([
    { action: "Phone call", result: "Purchased", valueUsd: 500 },
    { action: "Phone call", result: "No answer", valueUsd: 0 },
    { action: "Send a gift", result: "Interested", valueUsd: 0 },
    { action: "Send a gift", result: "Not interested", valueUsd: 0 },
  ]);
  assert.strictEqual(summary.contacts, 4);
  assert.strictEqual(summary.purchased, 1);
  assert.strictEqual(summary.conversion, 0.25);
  assert.strictEqual(summary.revenue, 500);
  assert.strictEqual(summary.actions.find((a) => a.action === "Phone call").conversion, 0.5);
  assert.strictEqual(Results.summarize([]).conversion, 0);
});

test("simulated pilot compares both teams at the same contact count", () => {
  const pilot = Results.compare(Results.PILOT);
  assert.strictEqual(pilot.without.contacts, pilot.with.contacts);
  assert.strictEqual(pilot.extraPurchases, 3);
  assert.strictEqual(pilot.extraRevenue, 14200000);
  assert.ok(Math.abs(pilot.revenueUplift - 0.44375) < 1e-9);
});

test("every aircraft photo exists", () => {
  for (const a of DATA.aircraft) assert.ok(fs.existsSync(path.join(__dirname, "..", a.image)), a.image);
});

test("T9: an added person with no purchases is a lead", () => {
  const added = Store.addCustomer(base, { name: "Test Person", segment: "Corporate", city: "Rome", phone: "555" });
  assert.strictEqual(added.id, 3);
  assert.ok(Store.customers(base).some((c) => c.id === added.id));
  assert.strictEqual(Analysis.analyze(added, [], cycles, TODAY), null);
  Store.reset();
});

test("T10: a removed person is gone, and their id is not reused while added", () => {
  const added = Store.addCustomer(base, { name: "Test Person", segment: "Corporate", city: "Rome", phone: "555" });
  Store.removeCustomer(1);
  Store.removeCustomer(added.id);
  assert.deepStrictEqual(Store.customers(base).map((c) => c.id), [2]);
  assert.strictEqual(Store.addCustomer(base, { name: "Next", segment: "Airline", city: "Rome", phone: "555" }).id, 4);
  Store.reset();
  assert.strictEqual(Store.customers(base).length, 2);
});

test("every featured advertisement aircraft is in the catalog", () => {
  for (const model of ["Cirrus SR22", "Bombardier Challenger 300", "Boeing 737-800"]) {
    assert.ok(DATA.aircraft.some((a) => a.model === model));
  }
});

test("generated data includes every kind of customer", () => {
  const counts = DATA.customers.map((c) => DATA.purchases.filter((p) => p.customerId === c.id).length);
  assert.ok(counts.some((n) => n === 0));
  assert.ok(counts.some((n) => n === 1));
  assert.ok(counts.some((n) => n >= 2));
  assert.ok(DATA.purchases.every((p) => p.date <= DATA.today));
});
