// Communication module: picks how to approach a customer and when.
const Communication = (() => {
  const ACTIONS = {
    Due: { high: "Personal visit", standard: "Phone call" },
    Warming: { high: "Send a gift", standard: "Send a brochure" },
    "Not yet": { high: "No contact", standard: "No contact" },
  };
  // Work order for the list: lower comes first.
  const QUEUE_ORDER = ["Interested", "Due", "Warming", "Not yet", "Overdue", "Paused"];
  const PRIORITY_QUEUES = ["Interested", "Due", "Warming"];

  const suggestAction = (status, isHighValue) => ACTIONS[status][isHighValue ? "high" : "standard"];

  // Lowest total spend that still falls within the top 25% of a group.
  function highValueThreshold(spends) {
    if (spends.length === 0) return Infinity;
    const sorted = [...spends].sort((a, b) => b - a);
    return sorted[Math.ceil(sorted.length * 0.25) - 1];
  }

  // One threshold per segment, so each customer is compared with similar buyers.
  function segmentThresholds(entries) {
    const groups = {};
    for (const { segment, spend } of entries) (groups[segment] ||= []).push(spend);
    return Object.fromEntries(Object.entries(groups).map(([segment, spends]) => [segment, highValueThreshold(spends)]));
  }

  const addOneYear = (iso) => `${Number(iso.slice(0, 4)) + 1}${iso.slice(4)}`;

  // Combines the prediction with the last recorded outcome. A purchase on or after
  // the outcome date replaces that outcome.
  function decide(result, isHighValue, lastOutcome, today) {
    const base = result.overdue ? "Overdue" : result.status;
    const normal = { queue: base, action: suggestAction(result.status, isHighValue), note: "" };
    if (!lastOutcome || result.lastPurchase.date >= lastOutcome.date) return normal;

    if (lastOutcome.result === "Interested") {
      return { queue: "Interested", action: suggestAction("Due", isHighValue), note: "Said they were interested. Follow up first." };
    }
    if (lastOutcome.result === "Not interested") {
      const until = addOneYear(lastOutcome.date);
      if (today < until) return { queue: "Paused", action: "No contact", note: `Said they were not interested. Paused until ${until}.`, until };
    }
    if (lastOutcome.result === "No answer") {
      return { ...normal, note: "No answer last time. Try again." };
    }
    return normal;
  }

  const compareContacts = (a, b) =>
    QUEUE_ORDER.indexOf(a.decision.queue) - QUEUE_ORDER.indexOf(b.decision.queue) ||
    b.result.readiness - a.result.readiness;

  return { QUEUE_ORDER, PRIORITY_QUEUES, suggestAction, highValueThreshold, segmentThresholds, decide, compareContacts };
})();

if (typeof module !== "undefined") module.exports = Communication;
