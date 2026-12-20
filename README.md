# Field to Pilot

**Which customers did your scoring rule miss?** Plan a small market test from field observations, previous experiments and the hours your team actually has.

[Open the interactive demo](https://alfiezgx-dev.github.io/field-to-pilot/) · [Download the offline app](https://raw.githubusercontent.com/alfiezgx-dev/field-to-pilot/main/index.html) · [中文指南](README.zh-CN.md) · [Field guide](FIELDWORK.md)

[![Fictional allocation showing how a segment below a score of 70 changes the plan](assets/preview.webp)](https://alfiezgx-dev.github.io/field-to-pilot/)

## The customer nobody called

Imagine selling an AI camera for print inspection. Your team calls the biggest plants first. In a small label shop, you notice an operator comparing the first label on a new job with the last one from the previous job. What if **how often a line changes jobs** matters more than how much it prints?

The shop scores **54**. The cutoff is **70**. Pull the excluded accounts back into the analysis and check the economics against the same control, cost and staffing rules.

| Fictional comparison | Invited | Control | Modelled net for the next batch | Decision |
| --- | ---: | ---: | ---: | --- |
| Short-run label shops | 80/500 | 30/500 | £1,750 | Test despite the score |
| Contract packers | 90/500 | 55/500 | £800 | Test |
| Trade fair contacts | 138/500 | 48/500 | Withheld | Only invitees got a discount |
| Refill stations | Unknown | Unknown | Withheld | Check whether a camera could see the error |

All seven segments, notes, counts and costs are invented. The projected total changes from **£800 to £2,550** under the same £1,200 and 16-hour limits. This illustrates a decision rule. No commercial results or live users are claimed.

## Try it in a minute

1. Open **Short-run label shops**. Look at the barcode objection and the draft invitation. Could an existing scanner already solve the problem?
2. In **Allocation**, select **Cut hours in half**. Only the label shops remain. Select **Reset**, then set the old score floor to 54. The difference between the plans disappears.
3. Open **Refill stations**. Even with no historical trial, you can calculate the lift needed to cover costs and your buffer. You cannot estimate the return.
4. In **Readout**, choose the label shops and **Load a fictional readout**. Change invited successes from 14 to 11. The decision flips from repeating the test to pausing. Uncheck the quality box to see why incomparable groups get no verdict on returns.

**Export brief** saves the current plan, contrary evidence and selected campaign drafts as Markdown. **Save inputs** saves the plan as JSON. Readout entries are separate and clear on reload. The app never contacts prospects or spends money.

## Use your own research

Save [index.html](https://raw.githubusercontent.com/alfiezgx-dev/field-to-pilot/main/index.html) and open it locally in a modern browser. No installation, account, model key or server is required. Import a private copy of [inspection.json](examples/inspection.json) using **Import JSON**. Replace every example field with aggregate data you can use. Keep private inputs outside the repository.

Starting with interviews alone? Use the last segment as a template. Set `design` to `untested` and both counts to `null`. Read the [research and campaign worksheet](FIELDWORK.md) for interview questions, data definitions and an example of a failed assumption.

## How it decides

- **Observed lift** equals the outcome rate among accounts assigned an invitation minus the rate in a concurrent control. Use every assigned account, including non-responders.
- **Projected net** equals invitations × (lift − buffer) × contribution per incremental outcome − full batch cost. One percentage point (pp) equals 0.01. The label-shop example is 100 × (0.10 − 0.01) × £250 − £500 = £1,750.
- **Hurdle** equals cost ÷ (invitations × contribution) + buffer. Only a strictly positive net after rounding to pennies can qualify.
- **Evidence** must be marked randomised with both groups above or at the sample floor. Observational, confounded, small and untested groups remain visible for investigation.
- **Allocation** checks every feasible subset of up to 16 disjoint segments, including spending nothing. The baseline alone enforces the old score floor. Ties favour lower cost, fewer hours, then input order.

Relaxing a cutoff expands the feasible set, so it can only improve or preserve the **modelled** optimum. A higher figure alone proves nothing about future performance. The model assumes comparable cohorts, stable unit economics, one indivisible batch per segment, no overlap and no spillovers. It cannot verify those assumptions. The buffer measures sensitivity. The sample floor does not establish statistical power. Review uncertainty, capacity and possible harm before a real pilot.

## Run from the command line

Node.js 18+ with no package installation. Run from the project root.

```sh
node cli.js
node cli.js examples/inspection.json --json
node cli.js examples/inspection.json --review examples/readout.json
node --test tests/model.test.js
node build.js --check
```

Edit `ui/`, `model.js` or the synthetic example, then run `node build.js` to regenerate the standalone app. This embeds the example in the public HTML. Keep real data in a separate file. For optional browser tests, install Python Playwright and Chromium, then run `python tests/ui_smoke.py`.

## Feedback

Where did the recommended batch differ from the choice you would make? [Open an issue](https://github.com/alfiezgx-dev/field-to-pilot/issues/new) with a minimal **fictional** example, the expected decision and the actual decision. Leave out names, contact details and internal numbers.

[MIT licence](LICENSE)
