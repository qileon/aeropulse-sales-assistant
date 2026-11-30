// Pages and interaction. The business rules live in the module files.
const page = document.getElementById("page");
const filters = { status: "Action", segment: "All" };
const catalogFilter = { segment: "All" };
let reelFormat = "vertical";
const SEGMENTS = ["Private owner", "Flight school", "Corporate", "Airline"];

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const money = (n) => "$" + n.toLocaleString("en-US");
const formatDate = (iso) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const aircraftById = (id) => DATA.aircraft.find((a) => a.id === id);

const aircraftPhoto = (a) => `<img class="photo" src="${a.image}" alt="${escapeHtml(a.model)} in service">`;

// Runs the three modules for every customer with history.
function buildModel() {
  const purchases = Store.purchases(DATA.purchases);
  const customers = Store.customers(DATA.customers);
  const cycles = Analysis.segmentCycles(customers, purchases);
  const historyOf = (id) => purchases.filter((p) => p.customerId === id);
  const spendOf = (list) => list.reduce((sum, p) => sum + p.priceUsd, 0);
  const thresholds = Communication.segmentThresholds(
    customers.map((c) => ({ segment: c.segment, spend: spendOf(historyOf(c.id)) })).filter((e) => e.spend > 0)
  );

  const contacts = [];
  const leads = [];
  for (const customer of customers) {
    const history = historyOf(customer.id);
    const result = Analysis.analyze(customer, history, cycles, DATA.today);
    if (!result) {
      leads.push(customer);
      continue;
    }
    const totalSpend = spendOf(history);
    const isHighValue = totalSpend >= thresholds[customer.segment];
    const owned = aircraftById(result.lastPurchase.aircraftId);
    const offered = Content.recommendAircraft(customer.segment, owned, DATA.aircraft);
    const decision = Communication.decide(result, isHighValue, Store.lastOutcome(customer.id), DATA.today);
    contacts.push({ customer, history, result, totalSpend, isHighValue, owned, offered, decision, action: decision.action });
  }
  contacts.sort(Communication.compareContacts);
  return { contacts, leads };
}

const statusBadge = ({ decision }) =>
  `<span class="badge queue-${decision.queue.replace(" ", "-").toLowerCase()}">${decision.queue}</span>`;

const readinessBar = (readiness) => {
  const width = Math.min(readiness / 1.5, 1) * 100;
  return `<div class="readiness"><span class="num">${readiness.toFixed(2)}</span><span class="bar" aria-hidden="true"><i style="width:${width}%"></i></span></div>`;
};

const options = (values, selected) =>
  values.map(([value, label]) => `<option value="${escapeHtml(value)}" ${value === selected ? "selected" : ""}>${escapeHtml(label)}</option>`).join("");

function renderContacts() {
  const { contacts, leads } = buildModel();
  const count = (queue) => contacts.filter((c) => c.decision.queue === queue).length;
  const visible = contacts.filter((c) => {
    const statusOk =
      filters.status === "All" ||
      (filters.status === "Action" ? Communication.PRIORITY_QUEUES.includes(c.decision.queue) : c.decision.queue === filters.status);
    return statusOk && (filters.segment === "All" || c.customer.segment === filters.segment);
  });

  const rows = visible.map((c) => `<tr>
      <td><a href="#/customer/${c.customer.id}" class="strong">${escapeHtml(c.customer.name)}</a>
        <div class="muted">${escapeHtml(c.customer.segment)}${c.isHighValue ? " · High value" : ""}</div></td>
      <td>${statusBadge(c)}</td>
      <td>${readinessBar(c.result.readiness)}</td>
      <td>${c.result.confidence}</td>
      <td class="strong">${c.action}${c.decision.note ? `<div class="muted">${escapeHtml(c.decision.note)}</div>` : ""}</td>
      <td>${escapeHtml(c.offered.model)}</td>
    </tr>`).join("");

  page.innerHTML = `
    <h1>Today's Contacts</h1>
    <p class="lead">Who to contact, how to contact them, and which aircraft to offer.</p>
    <section class="stats" aria-label="Summary">
      ${Communication.QUEUE_ORDER.map((q) => `<div class="stat"><b>${count(q)}</b><span>${q}</span></div>`).join("")}
      <div class="stat"><b>${leads.length}</b><span>Ad leads</span></div>
    </section>
    <div class="filters">
      <label>Status
        <select id="filter-status">${options([["Action", "Priority list"], ...Communication.QUEUE_ORDER.map((q) => [q, q]), ["All", "All"]], filters.status)}</select>
      </label>
      <label>Segment
        <select id="filter-segment">${options([["All", "All segments"], ...SEGMENTS.map((s) => [s, s])], filters.segment)}</select>
      </label>
      <span class="muted">${visible.length} customers, in work order</span>
    </div>
    <div class="table-wrap"><table>
      <thead><tr><th>Customer</th><th>Status</th><th>Readiness</th><th>Confidence</th><th>Suggested action</th><th>Offer</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="6" class="muted">No customers match these filters.</td></tr>`}</tbody>
    </table></div>`;

  document.getElementById("filter-status").onchange = (e) => { filters.status = e.target.value; renderContacts(); };
  document.getElementById("filter-segment").onchange = (e) => { filters.segment = e.target.value; renderContacts(); };
}

function purchaseFormHtml(customer, title) {
  const models = DATA.aircraft.filter((a) => a.segment === customer.segment).map((a) => [String(a.id), a.model]);
  return `<section class="card">
    <h2>${title}</h2>
    <form id="purchase-form">
      <label>Aircraft <select name="aircraft">${options(models, models[0][0])}</select></label>
      <label>Purchase date <input type="date" name="date" required max="${DATA.today}" value="${DATA.today}"></label>
      <p class="form-error" id="purchase-error" role="alert"></p>
      <button type="submit" class="secondary">Add purchase</button>
    </form>
  </section>`;
}

function bindPersonActions(customer, rerender) {
  const history = Store.purchases(DATA.purchases).filter((p) => p.customerId === customer.id);
  document.getElementById("purchase-form").onsubmit = (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const date = form.get("date");
    // A second purchase on the same date would make the gap zero and distort the cycle.
    if (history.some((p) => p.date === date)) {
      document.getElementById("purchase-error").textContent = "This customer already has a purchase on that date.";
      return;
    }
    const aircraft = aircraftById(Number(form.get("aircraft")));
    Store.addPurchase({ customerId: customer.id, aircraftId: aircraft.id, date, priceUsd: aircraft.priceUsd });
    rerender();
  };
  document.getElementById("remove-person").onclick = () => {
    if (confirm(`Remove ${customer.name}?`)) {
      Store.removeCustomer(customer.id);
      location.hash = "#/people";
    }
  };
}

function renderLead(lead) {
  page.innerHTML = `
    <a class="back" href="#/media">← Media</a>
    <div class="title-row"><h1>${escapeHtml(lead.name)}</h1><button type="button" class="danger" id="remove-person">Remove person</button></div>
    <p class="lead">${escapeHtml(lead.segment)} · ${escapeHtml(lead.city)} · ${escapeHtml(lead.phone)} · Lead</p>
    <div class="grid-2">
      <section class="card highlight">
        <h2>Suggested action</h2>
        <p class="action">Show advertising</p>
        <p>This person has no purchase history, so there is no cycle to predict. Adding a purchase moves them to the contact list.</p>
      </section>
      ${purchaseFormHtml(lead, "Add a purchase")}
    </div>`;
  bindPersonActions(lead, () => renderCustomer(lead.id));
}

function renderCustomer(id) {
  const { contacts, leads } = buildModel();
  const c = contacts.find((x) => x.customer.id === id);
  const lead = leads.find((x) => x.id === id);
  if (lead) {
    renderLead(lead);
    return;
  }
  if (!c) {
    page.innerHTML = `<h1>Person not found</h1><p><a href="#/people">Back to People</a></p>`;
    return;
  }
  const { customer, result, owned, offered, decision } = c;
  const timeline = [...c.history].sort((a, b) => b.date.localeCompare(a.date)).map((p) =>
    `<tr><td>${formatDate(p.date)}</td><td>${escapeHtml(aircraftById(p.aircraftId).model)}</td><td class="right">${money(p.priceUsd)}</td></tr>`
  ).join("");
  const outcomes = Store.outcomes(customer.id).reverse().map((o) =>
    `<li><b>${escapeHtml(o.result)}</b> <span class="muted">${formatDate(o.date)} · ${escapeHtml(o.action)}</span>${o.notes ? `<div>${escapeHtml(o.notes)}</div>` : ""}</li>`
  ).join("");

  page.innerHTML = `
    <a class="back" href="#/contacts">← Today's Contacts</a>
    <div class="title-row"><h1>${escapeHtml(customer.name)}</h1><button type="button" class="danger" id="remove-person">Remove person</button></div>
    <p class="lead">${escapeHtml(customer.segment)} · ${escapeHtml(customer.city)} · ${escapeHtml(customer.phone)}${c.isHighValue ? " · High value" : ""}</p>
    <div class="grid-2">
      <section class="card highlight">
        <h2>Suggested action</h2>
        <p class="action">${c.action}</p>
        <div>${statusBadge(c)} <span class="badge">${result.confidence} confidence</span></div>
        <h3>Why</h3>
        ${decision.note ? `<p class="strong">${escapeHtml(decision.note)}</p>` : ""}
        <p>${escapeHtml(Analysis.explain(customer, result))}</p>
        <dl class="facts">
          <div><dt>Cycle</dt><dd>${result.cycleYears.toFixed(1)} years</dd></div>
          <div><dt>Readiness</dt><dd>${result.readiness.toFixed(2)}</dd></div>
          <div><dt>Predicted next</dt><dd>${formatDate(result.predictedNext)}</dd></div>
          <div><dt>Total spend</dt><dd>${money(c.totalSpend)}</dd></div>
        </dl>
      </section>
      <section class="card">
        <h2>Offer: ${escapeHtml(offered.model)}</h2>
        ${aircraftPhoto(offered)}
        <p>${escapeHtml(offered.description)}</p>
        <p class="muted">${offered.seats} seats · ${offered.rangeNm.toLocaleString("en-US")} nm · ${offered.cruiseKts} kts · ${money(offered.priceUsd)}</p>
        <h3>Talking point</h3>
        <p>${escapeHtml(Content.talkingPoint(result, owned, offered, decision))}</p>
      </section>
      <section class="card">
        <h2>Purchase history</h2>
        <div class="table-wrap"><table><thead><tr><th>Date</th><th>Aircraft</th><th class="right">Price</th></tr></thead><tbody>${timeline}</tbody></table></div>
      </section>
      <section class="card">
        <h2>Record outcome</h2>
        <form id="outcome-form">
          <label>Result
            <select name="result">${options(["Interested", "Not interested", "No answer", "Purchased"].map((r) => [r, r]), "Interested")}</select>
          </label>
          <label>Notes <textarea name="notes" rows="2" maxlength="300"></textarea></label>
          <p class="muted">"Purchased" adds the ${escapeHtml(offered.model)} to this customer's history and updates the prediction.</p>
          <button type="submit">Save outcome</button>
        </form>
        ${outcomes ? `<h3>Previous outcomes</h3><ul class="outcomes">${outcomes}</ul>` : ""}
      </section>
      ${purchaseFormHtml(customer, "Add an earlier purchase")}
    </div>`;
  bindPersonActions(customer, () => renderCustomer(id));

  document.getElementById("outcome-form").onsubmit = (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const outcome = form.get("result");
    const purchased = outcome === "Purchased";
    // One purchase per customer per day, so a double submit cannot distort the cycle or the results.
    if (purchased && result.lastPurchase.date === DATA.today) return;
    Store.addOutcome({
      customerId: customer.id, date: DATA.today, action: c.action, result: outcome,
      notes: form.get("notes").trim(), valueUsd: purchased ? offered.priceUsd : 0,
    });
    if (purchased) {
      Store.addPurchase({ customerId: customer.id, aircraftId: offered.id, date: DATA.today, priceUsd: offered.priceUsd });
    }
    renderCustomer(id);
  };
}

function renderResults() {
  const summary = Results.summarize(Store.allOutcomes());
  const pilot = Results.compare(Results.PILOT);
  const percent = (value) => `${Math.round(value * 100)}%`;
  const pilotRow = (label, read) => `<tr><td class="strong">${label}</td>
    <td class="right">${read(pilot.without)}</td><td class="right">${read(pilot.with)}</td></tr>`;
  const rows = summary.actions.map((a) => `<tr><td class="strong">${escapeHtml(a.action)}</td>
    <td class="right">${a.contacts}</td><td class="right">${a.purchased}</td><td class="right">${percent(a.conversion)}</td></tr>`).join("");
  page.innerHTML = `
    <h1>Results</h1>
    <p class="lead">What the recorded contacts have produced. These numbers come only from outcomes entered in this demo.</p>
    <section class="stats results" aria-label="Results summary">
      <div class="stat"><b>${summary.contacts}</b><span>Contacts recorded</span></div>
      <div class="stat"><b>${summary.interested}</b><span>Interested</span></div>
      <div class="stat"><b>${summary.purchased}</b><span>Purchases</span></div>
      <div class="stat"><b>${percent(summary.conversion)}</b><span>Conversion</span></div>
      <div class="stat"><b>${money(summary.revenue)}</b><span>Sales value</span></div>
    </section>
    <h2 class="section-title">By suggested action</h2>
    <div class="table-wrap"><table>
      <thead><tr><th>Action</th><th class="right">Contacts</th><th class="right">Purchases</th><th class="right">Conversion</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="4" class="muted">No outcomes yet. Record one on a customer's page.</td></tr>`}</tbody>
    </table></div>
    <h2 class="section-title">Simulated pilot: does it increase sales?</h2>
    <p class="muted">Example scenario with invented figures, not real sales. Two equal teams, ${Results.PILOT.months} months, same number of contacts.</p>
    <section class="stats results" aria-label="Simulated pilot summary">
      <div class="stat"><b>+${percent(pilot.revenueUplift)}</b><span>Sales value</span></div>
      <div class="stat"><b>+${pilot.extraPurchases}</b><span>Purchases</span></div>
      <div class="stat"><b>${money(pilot.extraRevenue)}</b><span>Extra sales value</span></div>
    </section>
    <div class="table-wrap"><table>
      <thead><tr><th>Measure</th><th class="right">${pilot.without.label}</th><th class="right">${pilot.with.label}</th></tr></thead>
      <tbody>
        ${pilotRow("Customers", (t) => t.customers)}
        ${pilotRow("Contacts", (t) => t.contacts)}
        ${pilotRow("Purchases", (t) => t.purchased)}
        ${pilotRow("Conversion", (t) => `${(t.conversion * 100).toFixed(1)}%`)}
        ${pilotRow("Average sale", (t) => money(t.averageSale))}
        ${pilotRow("Sales value", (t) => money(t.revenue))}
      </tbody>
    </table></div>`;
}

function renderPeople() {
  const { contacts, leads } = buildModel();
  const everyone = [
    ...contacts.map((c) => ({ person: c.customer, type: "Customer", status: statusBadge(c) })),
    ...leads.map((l) => ({ person: l, type: "Lead", status: `<span class="badge">Advertising</span>` })),
  ].sort((a, b) => a.person.name.localeCompare(b.person.name));

  page.innerHTML = `
    <h1>People</h1>
    <p class="lead">Add or remove people. Someone with no purchases is a lead and goes to Media automatically.</p>
    <section class="card add-person">
      <h2>Add a person</h2>
      <form id="person-form" class="form-row">
        <label>Name <input name="name" required maxlength="80"></label>
        <label>Segment <select name="segment">${options(SEGMENTS.map((s) => [s, s]), SEGMENTS[0])}</select></label>
        <label>City <input name="city" required maxlength="60"></label>
        <label>Phone <input name="phone" required maxlength="30"></label>
        <button type="submit">Add person</button>
      </form>
    </section>
    <div class="filters"><label>Search <input id="people-search" type="search" placeholder="Name"></label>
      <span class="muted" id="people-count"></span></div>
    <div class="table-wrap"><table>
      <thead><tr><th>Name</th><th>Segment</th><th>City</th><th>Type</th><th>Status</th><th></th></tr></thead>
      <tbody id="people-rows"></tbody>
    </table></div>`;

  const drawRows = (query) => {
    const shown = everyone.filter((e) => e.person.name.toLowerCase().includes(query.trim().toLowerCase()));
    document.getElementById("people-count").textContent = shown.length === 1 ? "1 person" : `${shown.length} people`;
    document.getElementById("people-rows").innerHTML = shown.map((e) => `<tr>
      <td><a class="strong" href="#/customer/${e.person.id}">${escapeHtml(e.person.name)}</a></td>
      <td>${escapeHtml(e.person.segment)}</td><td>${escapeHtml(e.person.city)}</td><td>${e.type}</td><td>${e.status}</td>
      <td class="right"><button type="button" class="danger small" data-remove="${e.person.id}">Remove</button></td>
    </tr>`).join("") || `<tr><td colspan="6" class="muted">No people match this search.</td></tr>`;
  };
  drawRows("");

  document.getElementById("people-search").oninput = (e) => drawRows(e.target.value);
  document.getElementById("people-rows").onclick = (e) => {
    const id = Number(e.target.dataset.remove);
    if (!id) return;
    const entry = everyone.find((x) => x.person.id === id);
    if (confirm(`Remove ${entry.person.name}?`)) {
      Store.removeCustomer(id);
      renderPeople();
    }
  };
  document.getElementById("person-form").onsubmit = (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const field = (name) => form.get(name).trim();
    if (!field("name") || !field("city") || !field("phone")) return;
    const added = Store.addCustomer(DATA.customers, {
      name: field("name"), segment: field("segment"), city: field("city"), phone: field("phone"),
    });
    location.hash = `#/customer/${added.id}`;
  };
}

function renderCatalog() {
  const items = DATA.aircraft
    .filter((a) => catalogFilter.segment === "All" || a.segment === catalogFilter.segment)
    .map((a) => `<article class="card plane">
      ${aircraftPhoto(a)}
      <h2>${escapeHtml(a.model)}</h2>
      <p class="muted">${escapeHtml(a.segment)} · Class ${a.classRank} of 3</p>
      <p>${escapeHtml(a.description)}</p>
      <dl class="facts">
        <div><dt>Seats</dt><dd>${a.seats}</dd></div>
        <div><dt>Range</dt><dd>${a.rangeNm.toLocaleString("en-US")} nm</dd></div>
        <div><dt>Cruise</dt><dd>${a.cruiseKts} kts</dd></div>
        <div><dt>Price</dt><dd>${money(a.priceUsd)}</dd></div>
      </dl>
    </article>`).join("");

  page.innerHTML = `
    <h1>Aircraft Catalog</h1>
    <p class="lead">The aircraft salespeople can offer, by customer segment.</p>
    <div class="filters"><label>Segment
      <select id="catalog-segment">${options([["All", "All segments"], ...SEGMENTS.map((s) => [s, s])], catalogFilter.segment)}</select>
    </label></div>
    <div class="grid-3">${items}</div>`;
  document.getElementById("catalog-segment").onchange = (e) => { catalogFilter.segment = e.target.value; renderCatalog(); };
}

function renderMedia() {
  const { leads } = buildModel();
  const rows = leads.map((l) => `<tr><td><a class="strong" href="#/customer/${l.id}">${escapeHtml(l.name)}</a></td><td>${escapeHtml(l.segment)}</td><td>${escapeHtml(l.city)}</td></tr>`).join("");
  page.innerHTML = `
    <h1>Media</h1>
    <p class="lead">Leads have no purchase history, so there is no cycle to predict. They see advertising instead of a sales call.</p>
    <div class="format-switch" role="group" aria-label="Video format">
      <button type="button" data-format="vertical">Vertical</button>
      <button type="button" data-format="horizontal">Horizontal</button>
    </div>
    <video id="reel" class="reel" controls preload="metadata"></video>
    <h2 class="section-title">Advertising leads (${leads.length})</h2>
    <div class="table-wrap"><table><thead><tr><th>Lead</th><th>Segment</th><th>City</th></tr></thead><tbody>${rows || `<tr><td colspan="3" class="muted">No leads. Add one on the People page.</td></tr>`}</tbody></table></div>`;

  const reel = document.getElementById("reel");
  const buttons = [...document.querySelectorAll("[data-format]")];
  // Switching keeps the time and whether the video was playing.
  const showFormat = (format, time = 0, resume = false) => {
    reelFormat = format;
    reel.className = `reel ${format}`;
    reel.src = `videos/halcyon-reel-${format}.mp4`;
    reel.onloadedmetadata = () => {
      reel.currentTime = time;
      if (resume) reel.play();
    };
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.format === format)));
  };
  buttons.forEach((b) => {
    b.onclick = () => {
      if (b.dataset.format !== reelFormat) showFormat(b.dataset.format, reel.currentTime, !reel.paused);
    };
  });
  showFormat(reelFormat);
}

function renderOverview() {
  const { contacts, leads } = buildModel();
  const toContact = contacts.filter((c) => Communication.PRIORITY_QUEUES.includes(c.decision.queue)).length;
  const due = contacts.filter((c) => c.decision.queue === "Due").length;
  const step = (title, value, question, href) => `<a class="flow-step" href="${href}">
      <span class="flow-name">${title}</span>
      <b>${value}</b>
      <span class="muted">${question}</span>
    </a>`;

  page.innerHTML = `
    <h1>Overview</h1>
    <p class="lead">Two routes to a sale: existing customers get a contact at the right time, and new people see advertising first.</p>
    <h2>Existing customers</h2>
    <div class="flow-lane">
      ${step("Analysis", due, "customers due now", "#/analysis")}
      ${step("Communication", toContact, "to contact, and how", "#/contacts")}
      ${step("Content", "+1 class", "the next aircraft class up", "#/content")}
      ${step("Product", DATA.aircraft.length, "aircraft to offer", "#/catalog")}
      ${step("Customer", contacts.length, "customers on record", "#/people")}
    </div>
    <a class="flow-feedback" href="#/results"><span aria-hidden="true">↩</span> <span><span class="strong">Customer feedback:</span> each recorded outcome changes the next decision (${Store.allOutcomes().length} recorded).</span></a>
    <h2 class="section-title">New people</h2>
    <div class="flow-lane">
      ${step("Lead", leads.length, "people with no purchases", "#/people")}
      ${step("Media", "32 s", "horizontal and vertical ad", "#/media")}
      <p class="flow-note">A first purchase moves a lead to Customer, and Analysis starts from there.</p>
    </div>`;
}

function renderAnalysis() {
  const { contacts } = buildModel();
  const cycles = Analysis.segmentCycles(Store.customers(DATA.customers), Store.purchases(DATA.purchases));
  const rows = SEGMENTS.map((segment) => {
    const group = contacts.filter((c) => c.customer.segment === segment);
    const due = group.filter((c) => c.decision.queue === "Due").length;
    return `<tr><td class="strong">${segment}</td><td class="right">${group.length}</td>
      <td class="right">${(cycles[segment] ?? cycles.overall).toFixed(1)} years</td><td class="right">${due}</td></tr>`;
  }).join("");
  page.innerHTML = `
    <a class="back" href="#/overview">← Overview</a>
    <h1>Analysis</h1>
    <p class="lead">Readiness = years since last purchase ÷ usual purchase cycle. It shows who is likely to buy soon.</p>
    <div class="grid-2">
      <section class="card">
        <h2>Readiness limits</h2>
        <div class="table-wrap"><table>
          <thead><tr><th>Readiness</th><th>Status</th></tr></thead>
          <tbody>
            <tr><td>Below 0.70</td><td>Not yet</td></tr>
            <tr><td>0.70 to 0.89</td><td>Warming</td></tr>
            <tr><td>0.90 to 1.50</td><td>Due</td></tr>
            <tr><td>Above 1.50</td><td>Overdue</td></tr>
          </tbody>
        </table></div>
      </section>
      <section class="card">
        <h2>Purchase cycle by segment</h2>
        <div class="table-wrap"><table>
          <thead><tr><th>Segment</th><th class="right">Customers</th><th class="right">Average cycle</th><th class="right">Due</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
      </section>
    </div>`;
}

function renderContent() {
  const { contacts } = buildModel();
  const priority = contacts.filter((c) => Communication.PRIORITY_QUEUES.includes(c.decision.queue));
  const rows = priority.map((c) => `<tr>
      <td><a class="strong" href="#/customer/${c.customer.id}">${escapeHtml(c.customer.name)}</a><div class="muted">${escapeHtml(c.customer.segment)}</div></td>
      <td>${escapeHtml(c.owned.model)}</td>
      <td class="strong">${escapeHtml(c.offered.model)}</td>
      <td class="right">${money(c.offered.priceUsd)}</td>
    </tr>`).join("");
  page.innerHTML = `
    <a class="back" href="#/overview">← Overview</a>
    <h1>Content</h1>
    <p class="lead">What to offer each customer on the priority list: the next class up from the aircraft they own, within their segment.</p>
    <div class="table-wrap"><table>
      <thead><tr><th>Customer</th><th>Owns</th><th>Offer</th><th class="right">Price</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="4" class="muted">No customers on the priority list.</td></tr>`}</tbody>
    </table></div>`;
}

function route() {
  const [, section = "overview", id] = location.hash.split("/");
  document.querySelectorAll("[data-nav]").forEach((link) => {
    const current = link.dataset.nav === section
      || (section === "customer" && link.dataset.nav === "contacts")
      || ((section === "analysis" || section === "content") && link.dataset.nav === "overview");
    if (current) link.setAttribute("aria-current", "page"); else link.removeAttribute("aria-current");
  });
  if (section === "customer") renderCustomer(Number(id));
  else if (section === "people") renderPeople();
  else if (section === "results") renderResults();
  else if (section === "catalog") renderCatalog();
  else if (section === "media") renderMedia();
  else if (section === "contacts") renderContacts();
  else if (section === "analysis") renderAnalysis();
  else if (section === "content") renderContent();
  else renderOverview();
  window.scrollTo(0, 0);
}

document.getElementById("reset-demo").onclick = () => {
  if (confirm("Undo all changes made in this demo, including added and removed people?")) {
    Store.reset();
    route();
  }
};
window.addEventListener("hashchange", route);
route();
