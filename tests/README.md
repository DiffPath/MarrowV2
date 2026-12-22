# Tests for the Diagnosis tab

```
node tests/run.js
```

This runs every check that has a right answer and compares each count with the one recorded on 2026-12-22. It takes about
15 seconds and needs only Node. Run it after changing a rule, a weight, a finding or a comment. When a change is meant to
move a count, update the recorded one in `run.js`.

The app's own files are loaded and only the form is replaced, so these cannot tell that the page itself is broken. Open
`Marrow.html` and check the console too.

**Every case here is made up. Never put patient data in this folder: the repo is public.**

| script | question |
|---|---|
| `presentations.js` | Is an accepted diagnosis first as each typical case is entered: CBC, then aspirate, then core and stains, then genetics? |
| `combinations.js` | Across 768 combinations of counts, dysplasia, blasts and fibrosis, does anything lead whose features are not there? |
| `leave-one-out.js` | Does a right answer survive when any one input is blank? |
| `ages.js` | Does it survive at another age? |
| `entry-variants.js` | Does it survive when the same value is entered another way? |
| `no-suggestion.js` | Which combinations of a lesion and a blood count does nothing fit? |
| `author-requests.js` | Does every request the notes record from the app's author still hold? |
| `cards.js`, `random-forms.js` | Do the cards and comments draw without an error or malformed text? |
| `grammar.js` | Does any comment pair a plural subject with a singular verb? |
| `audits.js` | Does every weight have a rule and a source, and does a rule read every entered value? |

Three more print tables to read instead of a pass or fail:

| script | what it shows |
|---|---|
| `thresholds.js` | Which diagnosis is first as one value moves, such as blasts from 0 to 40%. The quickest way to see what a weight change did. |
| `cohort.js` | How often the marrow failure rules are first on made-up patients who have the disease, and on the marrows they are confused with. |
| `compare-versions.js` | Which of the 768 combinations changed their first suggestion between two versions. |

To compare with an older version:

```
git worktree add ../marrow-before <commit>
node tests/compare-versions.js ../marrow-before .
git worktree remove ../marrow-before
```

`node tests/run.js ../marrow-before` scores that version too. `no-suggestion.js` does not compare across 2026-12: its cutoff
(-5) belongs to the scoring scale introduced then.

The accepted answers were written from published frequencies and not from patients. A high score means the ranking agrees
with them, not that it is accurate. The results are in [docs/diagnosis.md](../docs/diagnosis.md) under "Likelihood review (2026-12)".

`engine.js` loads the app, `make-case.js` turns a short description into a filled-in form, and `show.js` prints a ranking
(`why()` lists one candidate's points).
