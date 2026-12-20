# From a workaround to a market test

Use this worksheet for one product, one measurable outcome and one decision window. Keep company records and identifiable interview notes out of the public repository. All examples here are fictional.

## 1. Watch the work before describing the product

Ask a practitioner who handles difficult cases and another who rarely sees the problem to reconstruct a recent shift.

- What was the last thing you checked before the job went out?
- Which clue made you stop? Can you show me what you compared?
- Walk me through a similar job where you skipped the check. What changed?
- What would happen if you stopped checking for a week? Who would notice first?
- When did your current workaround fail? When did it work perfectly?

Write the observable behaviour separately from your explanation. A strong emotional response suggests where to look next. It does not tell you how common the problem is.

| Line in the notebook | Example |
| --- | --- |
| Observation | An operator compared two labels at each changeover. |
| Hypothesis | Changeovers create more opportunities for artwork errors than long uninterrupted runs. |
| Alternative | The operator was training a colleague. The extra checks may disappear after onboarding. |
| Missing observation | Compare ordinary shifts with and without new staff at similar volumes. |
| Stop condition | Existing checks already catch the relevant errors at a lower total cost. |

## 2. Search the exclusions

Keep a reason for each exclusion in your private analysis. Start with operational rules such as account size. Keep consent, eligibility and safety requirements intact.

Compare high and low changeover frequency **within** similar print-volume bands. Check whether staff training, a sales event, an unusually busy week or an extra discount explains the apparent effect. Look at missing records and outcomes in both arms. If nobody in an excluded segment was ever invited, its invitation effect is unknown.

For a second opinion, give another analyst only the observation and the inclusion rule. Ask them to write down one cheaper explanation, the evidence that separates the explanations and the smallest test that could make both sides change their minds. Compare notes before seeing conversion rates.

## 3. Draft one invitation and its counterfactual

**Audience** · Production supervisors responsible for short runs.

**Question** · Does a changeover-specific invitation lead more eligible accounts to start a paid pilot within 30 days?

**Draft** · How do you spot an old artwork file after a short-run changeover? Bring two sample labels to a 15-minute camera demo and see which differences it flags.

**Control** · Continue the usual process without this invitation. Keep price, eligibility, service quality and other campaigns the same. If testing two messages, compare them in a separately designed experiment. An invitation versus silence cannot tell you which phrase worked.

**Before launching** · Confirm permission to contact, outcome window, distinct accounts, randomisation unit, holdout rules, sample size, spend limit, guardrails and who can pause. If a site has several related accounts, consider assigning by site. Check for spillovers. The app does not handle cluster-level inference.

**After the window** · Count all assigned accounts. Inspect complaints, discounting, support load and missing outcomes. Review statistical uncertainty independently. Treat a positive estimate as a reason to test again. Stop or redesign if the problem mechanism fails, even when response rates look good.

## 4. Translate the field notes into inputs

Start from [the example JSON](examples/inspection.json). Keep only the segments relevant to your decision. The last row works as a template for an idea with no trial. Use private working files outside the source folder.

| Input | Meaning |
| --- | --- |
| `product`, `outcome`, `synthetic` | Short description, one outcome with time window, and a Boolean. Keep the flag true for fictional or mixed examples. |
| `budget`, `hours` | Round limits in whole pounds and field hours. Include staffing costs in cash if incremental. The hours cap separately limits capacity. |
| `margin` | Contribution per incremental outcome in whole pounds, after fulfilment and before campaign costs. Use a common amount only if it makes sense for every segment. |
| `bufferPP`, `cutoff`, `minArm` | Whole percentage points subtracted from the observed gap, previous minimum score and minimum assigned accounts per arm. Use a cutoff of 0 if there was no rule. |
| `name`, `score` | Unique segment name and previous 0–100 score. Define mutually exclusive groups. Names alone cannot prevent overlap. |
| `batch`, `cost`, `hours` | Invitations, total cost of this entire test including measurement, and total field hours. The proposed plan reserves an equally sized control group. Verify that twice the batch size is available. |
| `design` | Use `randomised` only for a valid random comparison. Use `confounded` for mixed treatments, `observational` for non-random assignment, or `untested` for no trial. |
| `offer`, `control` | Each is [successes, assigned]. Use two nulls for untested ideas. Absence of data must remain distinct from zero successes. |
| `source`, `signal`, `challenge` | A traceable, non-identifying source label, field observation and competing explanation or test. |
| `owner`, `channel`, `copy` | Responsible role, permitted channel and a reviewable invitation draft. No contact details. |

Use 1–16 segments and integer inputs. Keep every text field on one line. The browser accepts JSON files up to 200,000 bytes. Every key in the example is required.

## 5. Read the next cohort separately

The [readout example](examples/readout.json) has 14 successes among 100 assigned invitations and 9 among 100 controls. With actual cost of £500, unit contribution of £250 and a 1 pp buffer, the estimated net after the buffer is £500. At 11 successes it is −£250. Three outcomes change the recommendation. Check uncertainty before acting.

Set `clean` to true only after verifying random assignment, equal conditions, no overlap and a complete observation window. Leave it false if unsure. Use **Readout** or run the following command from the repository root.

```sh
node cli.js examples/inspection.json --review examples/readout.json
```

The readout uses the plan's margin, buffer and sample floor. It does not merge the run into history. For the next round, preserve the original prediction, record what changed and state which belief the result weakened.
