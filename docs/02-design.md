# AeroPulse: Design

SDLC phase 3. Date: 2026-11-01.

## 1. Architecture

```
  Customers and purchases          Aircraft catalog
            |                             |
            v                             |
        ANALYSIS                          |
  cycle, readiness, status                |
       |            |                     |
  has history   no history                |
       |            |                     |
       v            v                     |
 COMMUNICATION    MEDIA                   |
 action to take   30-second ad            |
       |                                  |
       v                                  |
    CONTENT  <----------------------------+
 aircraft and talking point
       |
       v
  Salesperson contacts customer
       |
       v
  Outcome recorded ---> back to customer data
```

The rules are plain JavaScript functions, separate from the interface, so each one can be tested without opening the app.

## 2. Technology

| Need | Choice | Reason |
|---|---|---|
| Interface | HTML, CSS, JavaScript | Opens by double-clicking `index.html`; no installation or server |
| Base data | `js/data.js` | Loads in the browser from a local file |
| Saved outcomes | Browser localStorage | Stays on this computer and this browser |
| Tests | Node.js built-in test runner | No packages to install |
| Advertisement | MP4 videos rendered with three.js | Plays offline inside the app |

## 3. Project structure

```
index.html              App page
styles.css              Styling
js/
  data.js               Generated synthetic data
  analysis.js           Cycle, readiness, status
  communication.js      Suggested action
  content.js            Aircraft recommendation, talking point
  results.js            Contact and sales summary
  store.js              Saved people, outcomes and new purchases
  app.js                Pages and interaction
images/                 Aircraft photos and credits
scripts/generate_data.js
tests/rules.test.js
docs/
```

## 4. Data model

| Collection | Fields |
|---|---|
| `customers` | id, name, segment, phone, city |
| `aircraft` | id, model, segment, classRank, kind, seats, rangeNm, cruiseKts, priceUsd, description |
| `purchases` | id, customerId, aircraftId, date, priceUsd |
| `outcomes` | customerId, date, action, result, notes |

A customer with no purchases is a lead. All customer names and phone numbers are invented. Aircraft are real models with approximate figures. People added or removed in the app are saved in localStorage on top of the base data.

The demo runs on a fixed date of 2026-11-01, so the results stay the same whenever it is shown.

## 5. Screens

| Page | Content | Requirements |
|---|---|---|
| **Today's Contacts** | Summary counts; filters; ranked table with customer, status, readiness, confidence, action and aircraft | FR1, FR3, FR4, FR7 |
| **Customer Detail** | Reason in plain language, purchase history, recommended aircraft, talking point, outcome form, add purchase | FR2, FR4, FR5, FR8, FR13 |
| **People** | Add a person; searchable list of everyone; remove a person | FR11, FR12 |
| **Aircraft Catalog** | Aircraft cards with specifications and price, filtered by segment | FR6 |
| **Media** | Horizontal and vertical advertisement videos; leads with no history | FR9, FR10 |
| **Results** | Contacts, purchases, conversion and sales value by action | FR15 |

## 6. Advertisement

About 32 seconds, in horizontal and vertical versions, stored in `videos/`. It is a 3D skit rendered from code in `reel/` (three.js), with AI voices from ElevenLabs and word-timed subtitles: a salesperson asks AeroPulse who to call and what to offer, then AeroPulse names the salesperson as the next contact.

Photos in the catalog come from Wikimedia Commons and are stored locally, so the page works offline. Credits are in `images/CREDITS.md`. Halcyon is fictional and is not connected to any manufacturer or airline shown.

## 7. Design decisions

| Decision | Reason |
|---|---|
| Rules instead of a trained model | Every result can be explained, and synthetic data could not validate a model |
| Readiness instead of years since purchase | Customers have different cycles |
| Fixed demo date | Repeatable results in the presentation |
| Plain HTML, CSS and JavaScript | Simplest way to run locally and offline |
| The app never contacts customers | The salesperson stays in control |
