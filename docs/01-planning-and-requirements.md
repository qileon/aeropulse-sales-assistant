# AeroPulse: Planning and Requirements

SDLC phases 1 and 2. Status: draft for review. Date: 2026-11-01.

## 1. Problem

Halcyon Aircraft Sales (a fictional dealer) holds years of customer purchase history but does not use it to decide whom to contact. Sales staff rely on memory, so customers who are ready to replace an aircraft can be missed.

**Goal:** turn purchase history into a daily answer to three questions: who to contact, how to contact them, and which aircraft to offer.

## 2. Why this approach

| Source | What it supports |
|---|---|
| McKinsey (2023) | Commercial leaders rated lead identification (60%) and personalized outreach (53%) among the highest-impact use cases; outputs need human oversight and sensitive data needs protection |
| BCG (2024) | Sales assistants that give ranked recommendations with the reason for each; predictive decisions on who, what and when |
| Mercuri International | Sales process stages, including cross-selling, up-selling and customer retention |
| Business at OECD | AI should augment staff, who keep the final decision |

## 3. Scope

**In scope**
- A local app with the four modules from the whiteboard: Analysis, Communication, Content, Media
- Synthetic customer and purchase data
- Recording contact outcomes (the customer feedback loop)
- A 30-second product advertisement (bonus)
- A simple presentation

**Out of scope**
- Internet deployment, login and user accounts
- Real customer data
- Machine learning and LLM services
- Contacting customers from the app

## 4. Users

**Salesperson:** opens the app, sees who to contact today, follows the suggested action, records the outcome.

## 5. Module logic

### Analysis

| Value | Rule |
|---|---|
| Purchase cycle (2+ purchases) | Mean years between the customer's purchases; **high** confidence |
| Purchase cycle (1 purchase) | Mean cycle of the customer's segment; **low** confidence |
| Predicted next purchase | Last purchase date + purchase cycle |
| Readiness | Years since last purchase / purchase cycle |

| Readiness | Status |
|---|---|
| 0.90 or more | Due |
| 0.70 to 0.89 | Warming |
| Below 0.70 | Not yet |

A customer past 1.5 is **Overdue**, because they may have bought elsewhere, and is kept in a separate list to check first.

Work order: Interested, Due, Warming, Not yet, Overdue, Paused. Within each group, the highest readiness comes first. The priority list shows Interested, Due and Warming.

Customer segments: private owner, flight school, corporate, airline.

### Communication

| Status | High-value customer | Standard customer |
|---|---|---|
| Due | Personal visit | Phone call |
| Warming | Send a gift | Send a brochure |
| Not yet | No contact | No contact |

A customer is high-value when their total spend is in the top 25% of their own segment.

### Content

- Aircraft catalog with specifications, price range and description
- Recommended aircraft: the next class up from the customer's last aircraft, within their segment's catalog, or the same class if they already own the top one
- A short talking point based on the customer's history

### Media

- Leads with no purchase history have no cycle to calculate, so they are routed to advertising rather than to the contact list
- The 30-second advertisement plays inside the app

### Feedback

The salesperson records an outcome, and it changes the next decision:

| Outcome | Effect |
|---|---|
| Purchased | Added to the history; the prediction is recalculated |
| Interested | Moves to the top; the action becomes a visit or call |
| Not interested | Paused for one year |
| No answer | Action stays the same, with a note to try again |

The Results page summarizes contacts, purchases, conversion and sales value by suggested action. It also shows a simulated pilot that compares a usual call list with AeroPulse; those figures are invented for the demo and are not real sales.

## 6. Requirements

### Functional

| ID | Requirement |
|---|---|
| FR1 | Show a contact list in work order |
| FR2 | Show the reason for each recommendation in plain language |
| FR3 | Show the suggested action for each customer |
| FR4 | Recommend one aircraft for each customer |
| FR5 | Show the customer's profile and purchase history |
| FR6 | Provide a browsable aircraft catalog |
| FR7 | Filter the list by status and segment |
| FR8 | Record contact outcomes and update the prediction after a purchase |
| FR9 | Keep leads with no history off the contact list and show them for advertising |
| FR10 | Play the 30-second advertisement |
| FR11 | Add a person; with no purchases they become an advertising lead |
| FR12 | Remove a person from the lists and from all calculations |
| FR13 | Add a purchase to a person's history |
| FR14 | Let recorded outcomes change the next suggested action |
| FR15 | Show results from recorded outcomes |

### Non-functional

| ID | Requirement |
|---|---|
| NFR1 | Runs locally with no installation and no internet connection |
| NFR2 | Customer data stays on the machine |
| NFR3 | Every recommendation can be traced to a visible rule |
| NFR4 | The salesperson makes the final decision; the app never contacts anyone |
| NFR5 | The app and all its text are in English |

## 7. Data

About 200 synthetic customers and leads, with purchases across 20 years. The dataset is generated with a fixed seed so results can be repeated, and includes customers with one purchase, several purchases and no purchases. The aircraft are real models, with rounded, approximate specifications and prices.

## 8. Acceptance tests

| ID | Scenario | Expected result |
|---|---|---|
| T1 | 3 purchases, 3 years apart, last one 3 years ago | Due, high confidence |
| T2 | Same pattern, last purchase 1 year ago | Not yet |
| T3 | 1 purchase | Segment cycle used, low confidence |
| T4 | No purchases | Not on the contact list; shown as an advertising lead |
| T5 | Due and high-value | Personal visit |
| T6 | Readiness above 1.5 | Overdue |
| T7 | Purchase recorded | History updated, readiness falls |
| T8 | Network disconnected | App and advertisement still work |
| T9 | Person added with no purchases | Listed as an advertising lead |
| T10 | Person removed | Gone from all lists; Reset demo data restores them |
| T11 | Not interested | Paused for one year |
| T12 | Interested | First in the work order, with a visit or call |
| T13 | No answer | Same action, with a note to try again |
| T14 | Purchase on the outcome date | Purchase replaces the outcome |
| T15 | Mixed list | Sorted in work order |
| T16 | High value | Judged within each segment |
| T17 | Outcomes recorded | Correct results totals |

## 9. Risks

| Risk | Response |
|---|---|
| Rule-based logic may be challenged as "not AI" | Present it as explainable predictive analytics and explain why it suits this data |
| Synthetic data cannot prove real sales growth | State this in the presentation; the demo shows that the logic works, not its business impact |
| A past pattern may not predict the next purchase | Show confidence levels and leave the decision to the salesperson |

## 10. Deliverables

1. Working local app
2. 30-second advertisement
3. Simple presentation
4. These SDLC notes, as optional supporting material
