// Store: keeps people, outcomes and new purchases in this browser, on top of the base data.
const Store = (() => {
  const KEY = "aeropulse.v2";
  const empty = () => ({ outcomes: [], purchases: [], addedCustomers: [], removedIds: [] });

  function load() {
    try {
      return { ...empty(), ...JSON.parse(localStorage.getItem(KEY) || "{}") };
    } catch {
      return empty();
    }
  }

  let state = load();

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      // Storage can be blocked; changes then last until the page is closed.
    }
  }

  return {
    customers: (base) => [...base, ...state.addedCustomers].filter((c) => !state.removedIds.includes(c.id)),
    purchases: (base) => [...base, ...state.purchases],
    allOutcomes: () => [...state.outcomes],
    outcomes: (customerId) => state.outcomes.filter((o) => o.customerId === customerId),
    lastOutcome(customerId) {
      const list = state.outcomes.filter((o) => o.customerId === customerId);
      return list[list.length - 1] ?? null;
    },
    // Ids are never reused, so a new person cannot inherit a removed person's records.
    addCustomer(base, person) {
      const used = [...base, ...state.addedCustomers].map((c) => c.id);
      const customer = { ...person, id: Math.max(0, ...used) + 1 };
      state.addedCustomers.push(customer);
      save();
      return customer;
    },
    removeCustomer(id) {
      state.removedIds.push(id);
      save();
    },
    addOutcome(outcome) {
      state.outcomes.push(outcome);
      save();
    },
    addPurchase(purchase) {
      state.purchases.push(purchase);
      save();
    },
    reset() {
      state = empty();
      save();
    },
  };
})();

if (typeof module !== "undefined") module.exports = Store;
