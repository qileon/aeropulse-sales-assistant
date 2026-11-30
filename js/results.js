// Results: summarizes recorded outcomes so the team can see what the contacts produce.
const Results = (() => {
  const rate = (part, whole) => (whole === 0 ? 0 : part / whole);

  function summarize(outcomes) {
    const purchased = outcomes.filter((o) => o.result === "Purchased");
    const actions = [...new Set(outcomes.map((o) => o.action))].map((action) => {
      const group = outcomes.filter((o) => o.action === action);
      const sold = group.filter((o) => o.result === "Purchased").length;
      return { action, contacts: group.length, purchased: sold, conversion: rate(sold, group.length) };
    });
    return {
      contacts: outcomes.length,
      purchased: purchased.length,
      interested: outcomes.filter((o) => o.result === "Interested").length,
      conversion: rate(purchased.length, outcomes.length),
      revenue: purchased.reduce((sum, o) => sum + (o.valueUsd ?? 0), 0),
      actions: actions.sort((a, b) => b.contacts - a.contacts),
    };
  }

  // Invented scenario for the class demo: two equal sales teams over six months. Not real sales.
  const PILOT = {
    months: 6,
    without: { label: "Usual call list", customers: 40, contacts: 120, purchased: 8, revenue: 32000000 },
    with: { label: "With AeroPulse", customers: 40, contacts: 120, purchased: 11, revenue: 46200000 },
  };

  function compare(pilot) {
    const row = (team) => ({
      ...team,
      conversion: rate(team.purchased, team.contacts),
      averageSale: rate(team.revenue, team.purchased),
    });
    const without = row(pilot.without);
    const withSystem = row(pilot.with);
    return {
      without,
      with: withSystem,
      extraPurchases: withSystem.purchased - without.purchased,
      extraRevenue: withSystem.revenue - without.revenue,
      revenueUplift: rate(withSystem.revenue - without.revenue, without.revenue),
    };
  }

  return { summarize, compare, PILOT };
})();

if (typeof module !== "undefined") module.exports = Results;
