# Guilty If Charged

Chrome extension prototype for our Persuasive Design project (team Money Makers). When you click a checkout button on Amazon (Buy Now, Proceed to checkout, Place your order), a **quick check** asks if you really need it. Save it, close it and carry on, or say "Yes, I want it" and make your case to **the judge** in a short courtroom chat. The verdict is advice. You always decide.

Screens follow the team's Figma file (Low-Mid-Fi Wireframes Iteration 2, "Hi-fi prototype"): quick check, saved pop-up, courtroom rounds, deliberating, verdicts, totally okay, home window and settings.

## Try it (5 minutes)

1. Download this repo: **Code → Download ZIP** and unzip it, or `git clone` it.
2. Open `chrome://extensions`, turn on **Developer mode** (top right), click **Load unpacked**, and pick the unzipped folder.
3. The setup tab opens: welcome, then 4 steps (savings goal, skip list, your character, AI judge), then you're all set. The AI judge step needs your own API key (see below); it's checked with the provider before you can continue. Settings has the same 4 sections in the same order. (To see setup again: **Settings → Testing tools → Run setup again**.)
4. Go to amazon.com or amazon.ca and click **Buy Now** on a product, or **Proceed to checkout** in your cart.

After pulling new changes, click the reload icon on the extension in `chrome://extensions`, then refresh the Amazon tab.

Nothing gets bought by the extension. It only pauses the checkout button and clicks it again if you choose to go ahead.

## How it flows

Follows the "User flow map" and "Update user Flow" diagrams in the team's Figma.

1. **Shopping online.** You add something to your cart.
2. **You click a checkout button.** The skip list is checked item by item, for the items ticked for checkout. It matches each item's name and its Amazon category (looked up in the background as soon as the cart opens, then remembered). Skipped items don't count toward the price. If everything is on the skip list, there's no pop-up at all. Words for each category are in `SKIP_WORDS` in `src/content.js`.
3. **Quick check pop-up.**
   - "You're right. I'll save it": the money counts toward your goal. The saved screen has an **Add to wishlist** button if you want it later.
   - "Yes, I want it": the trial starts. With more than one item, you first pick which one to defend.
   - "Never ask about this item": that item never triggers a check-in again.
   - X ("not now"): the order goes through, no guilt message.
4. **The trial.** "Leave trial" works in any round. It goes back to the cart with no verdict.
5. **The judge's verdict.** Either "Save it" or "Go for it", with a one-line reason drawn from your answers.
6. **You decide.** The verdict is advice.
   - Saving moves the money to your goal; adding the item to your wishlist is your choice (**Add to wishlist**).
   - "Go for it": straight back to checkout.
   - Appealing a "Save it" ruling and buying anyway: goes through "Totally okay, you thought it through", then the order continues. (The Figma flow shows this for every purchase. The team chose to skip it after an approval.)

## How a trial works

The rules are in `src/flow.js`, so key moments always happen for the same reason, whether the lines come from the script or from AI.

| Moment | When it happens |
|---|---|
| **4 rounds** | The default experience. |
| **3 rounds** | Low motivation (two short or "idk" answers by round 3), or the case is already clear (score +4 or -4 by round 3). The verdict comes early. |
| **Expert witness** | Once, after answer 2, only if the case is too close to call (score -1 to +1). Price arguments call the price analyst, need or usage arguments call the cost-per-use analyst, anything else calls "future you". |
| **Recess (at most once)** | Before the last question, if the case isn't settled: either your last answers were on the fence ("maybe", "still thinking", "trying"), or it's leaning yes but hasn't cleared the bar. The court calls a short recess, then asks the last question. It never adds rounds: nobody goes past 4, and "Last question" is always the last one. |
| **Verdict** | Score +2 or more: go for it. Anything less: save it. |

Each answer is scored strong (+2), good (+1), neutral (0), weak (-1) or impulse (-2). It's also flagged if it's low effort or on the fence. In scripted mode the scoring comes from keywords in `src/script.js`. In AI mode the judge model scores it using the rubric in `src/background.js`, but it never decides what happens next.

## Who runs the court

Setup step 4 ("Connect your AI judge") and **Settings → AI judge** offer three choices. For an AI judge, bring your own key; it's checked with the provider before it's saved.

- **Claude (Anthropic API key).** Default model Claude Haiku 5.5. Make a key at platform.claude.com.
- **Any model (OpenRouter key).** Default `anthropic/claude-haiku-5.5`.
- **No API key (scripted judge, free).** Canned lines in `src/script.js`, filled in with the item, price and your goal. The court also falls back to it for a turn if an AI call fails.

Until a key is added (or "No API key" is picked), the toolbar pop-up and Settings show "Add your API key to start trials".

Pacing (how long the judge thinks, how long each line stays up) is in `PACE` at the top of `src/content.js`.

A Claude Pro or Max *subscription* can't be used to sign in to a third-party extension. If someone on the team has a Max, Ultra or Team plan, those include monthly API credits. Claim them in claude.ai under **Settings → Billing**, then make a key.

Keys are stored only in your own browser (`chrome.storage`). Don't commit them.

## Editing the judge's personality

Everything in `personality/` is plain Markdown that gets sent to the AI on every turn. Edit, save, then reload the extension.

- `judge.md`: the judge's character brief.
- `witness.md`: the expert witness's character brief.
- `example-trials.md`: sample hearings written by the team. The AI matches their voice, pacing and length, but never their facts. Add, edit or replace trials freely. Including a mix of outcomes helps.

None of these affect scripted mode. For that, edit `LINES` and `QUESTIONS` in `src/script.js`.

## Files

| File | Job |
|---|---|
| `manifest.json` | MV3 manifest. Runs on amazon.com, amazon.ca and localhost |
| `src/flow.js` | Hearing rules: rounds, witness, extra round, recess, verdict |
| `src/script.js` | Scripted court: questions, reactions, witness lines, verdict reasons |
| `src/content.js` | Finds the item, pauses the checkout button, draws every screen (shadow DOM) |
| `src/background.js` | AI court (Anthropic or OpenRouter) and the Urbanist font |
| `assets/characters/` | Judge and defendant art from the Figma "Character" sheet. One judge is picked at random per check-in; the defendant is set in Settings |
| `assets/ui/` | Pop-up border, medallion, courtroom bench, icons and the piggy-bank animation (loading and deliberating screens) |
| `personality/` | Judge and witness personalities, plus example trials, for AI mode |
| `welcome.*` | First-time setup flow (Figma "Setup pages" S1 to S5), opened on install |
| `options.*`, `popup.*`, `ui.css`, `shared.js` | Settings page and toolbar popup (Figma "Settings" and "Home window"), plus shared styles and helpers |
| `test/` | Mock Amazon cart and product pages for offline testing |

Debugging: open DevTools on the Amazon tab and filter the console by `[MM]`. It logs why a check-in did or didn't appear and how each answer was scored.

## Known gaps

- **API keys in the browser.** Fine for team testing, not for a release. A small proxy would fix that.
- **Amazon only.** Selectors were checked on live amazon.com in Nov 2026 and will drift.
- **Wishlist and reminders.** Items you add with **Add to wishlist** show under **Wishlist** in the toolbar pop-up (click to open the product, × to remove). There are no reminders yet.
- **No price comparison.** The Figma deliberating screen shows "Comparing prices", which would need a price API.
