// Analysis module: turns purchase history into a predicted next purchase.
const Analysis = (() => {
  const MS_PER_YEAR = 365.25 * 24 * 60 * 60 * 1000;
  const DUE_FROM = 0.9;
  const WARMING_FROM = 0.7;
  const OVERDUE_ABOVE = 1.5;

  const yearsBetween = (from, to) => (new Date(to) - new Date(from)) / MS_PER_YEAR;

  const byDate = (purchases) => [...purchases].sort((a, b) => a.date.localeCompare(b.date));

  // Mean years between purchases; null when there are fewer than two.
  function personalCycle(purchases) {
    if (purchases.length < 2) return null;
    const sorted = byDate(purchases);
    return yearsBetween(sorted[0].date, sorted[sorted.length - 1].date) / (sorted.length - 1);
  }

  // Mean personal cycle per segment, used for customers with a single purchase.
  function segmentCycles(customers, purchases) {
    const groups = {};
    const all = [];
    for (const customer of customers) {
      const cycle = personalCycle(purchases.filter((p) => p.customerId === customer.id));
      if (cycle === null) continue;
      (groups[customer.segment] ||= []).push(cycle);
      all.push(cycle);
    }
    const mean = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;
    const result = { overall: all.length ? mean(all) : 5 };
    for (const segment of Object.keys(groups)) result[segment] = mean(groups[segment]);
    return result;
  }

  function statusFor(readiness) {
    if (readiness >= DUE_FROM) return "Due";
    if (readiness >= WARMING_FROM) return "Warming";
    return "Not yet";
  }

  // Returns null for leads, who have no history to analyze.
  function analyze(customer, purchases, cycles, today) {
    if (purchases.length === 0) return null;
    const sorted = byDate(purchases);
    const last = sorted[sorted.length - 1];
    const own = personalCycle(sorted);
    const cycleYears = own ?? cycles[customer.segment] ?? cycles.overall;
    const yearsSinceLast = yearsBetween(last.date, today);
    const readiness = yearsSinceLast / cycleYears;
    const predicted = new Date(new Date(last.date).getTime() + cycleYears * MS_PER_YEAR);
    return {
      purchaseCount: sorted.length,
      cycleYears,
      confidence: own === null ? "Low" : "High",
      lastPurchase: last,
      yearsSinceLast,
      predictedNext: predicted.toISOString().slice(0, 10),
      readiness,
      status: statusFor(readiness),
      overdue: readiness > OVERDUE_ABOVE,
    };
  }

  function explain(customer, result) {
    const since = `The last purchase was ${result.yearsSinceLast.toFixed(1)} years ago`;
    const percent = Math.round(result.readiness * 100);
    const basis =
      result.confidence === "High"
        ? `This customer has bought ${result.purchaseCount} times, about every ${result.cycleYears.toFixed(1)} years.`
        : `This customer has one purchase on record, so the ${customer.segment.toLowerCase()} average of ${result.cycleYears.toFixed(1)} years is used.`;
    const overdue = result.overdue ? " That is well past the usual cycle, so they may have bought elsewhere." : "";
    return `${basis} ${since}, which is ${percent}% of that cycle.${overdue}`;
  }

  return { personalCycle, segmentCycles, statusFor, analyze, explain };
})();

if (typeof module !== "undefined") module.exports = Analysis;
