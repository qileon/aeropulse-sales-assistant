# AeroPulse Sales Assistant

This is a school project for learning how purchase history can help a sales team decide who to contact, how to contact them, and what to offer. The story is about a fictional aircraft dealer called Halcyon Aircraft Sales. All customer data is synthetic. The app runs in the browser and needs no server and no installation.

## What it does

- **Analysis:** finds each customer's usual purchase cycle and shows how ready they are to buy again.
- **Communication:** suggests the next action for each customer, such as call, email, or wait.
- **Content:** suggests the next aircraft class up from the one the customer owns, with a talking point.
- **Media:** plays a 30 second advertisement for new people who have no purchase history yet.
- **Feedback loop:** the salesperson records the result of each contact, and the next suggestion changes.
- Lets you add or remove people, add purchases, and reset the demo at any time.

## How to run

Double-click `index.html`. It opens in your default browser.

Everything you change is saved in the browser (localStorage). The **Reset demo** button clears it.

To run the tests, install Node.js and run this in the project folder:

```powershell
node --test tests/rules.test.js
```

To generate new synthetic data (optional):

```powershell
node scripts/generate_data.js
```

## Main files

- `index.html` is the app page.
- `styles.css` has the styling.
- `js/analysis.js`, `js/communication.js`, `js/content.js` and `js/results.js` hold the business rules.
- `js/store.js` keeps people, outcomes and new purchases in the browser.
- `js/app.js` draws the pages and handles clicks.
- `js/data.js` is the generated synthetic data.
- `videos/` has the two advertisement videos (vertical and horizontal).
- `docs/` has the planning, requirements and design notes.
- `tests/rules.test.js` tests the rules with the Node.js test runner.

## Limitations

The data is made up, so the results only show how the method works. There is no machine learning, no login, and the app does not contact customers. Aircraft photos come from Wikimedia Commons and their credits are in `images/CREDITS.md`.
