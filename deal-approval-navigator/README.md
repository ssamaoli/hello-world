# Deal Approval Navigator — public demo (V4.1)

Advisory routing prototype for Salesforce Studio deals. It shows who to contact first, the two parallel sign-off lanes (Salesforce Studio delivery and the account's AI Studio business), any additional or possible approvals, the P&L to use, and what is still to confirm.

**Demo only.** Thresholds are illustrative. Named contacts are masked in this public build. Only roles and mandate structure are shown. This navigator provides indicative routing only. It does not replace official Globant approvals, documented sign-offs or Finance governance.

It is a single static file (`index.html`) with no backend. Outside claude.ai, the Admin works as a local sandbox: edits stay in the visitor's browser tab. Nothing is stored and there is no verified identity.

## Tests

The tests use Playwright with Chromium:

```
node tests/qa-matrix.js index.html
```

They cover:
- the 40-scenario QA matrix;
- the extra regression cases (invalid numbers, mixed currencies, hybrid deal total, mandates, ambiguity, observed rules);
- 24 end-to-end UI checks, including 1366×768, 390×844, 320×568 and 768 widths, and touch targets of at least 44 px.

Form stability check (DOM identity, focus and scroll, on Chrome desktop and in iPhone emulation): `node tests/dom-stability.js index.html`

Results:
- `tests/results-after.txt` (V4.1);
- `tests/results-dom-stability.txt`;
- `tests/results-before-v3.2.txt` (previous version).
