# KPIT-Cimmunus — Exhaust Manifold Cracking UI Automation

Playwright UI automation for validating the **QSK60 T4 6323177 Exhaust Manifold Cracking** issue in the Cummins **Problem Solving Hub** (PPS Dashboard). The test compares Step 0 (Escalate) content against reference data from the Summary of Failures PDF and generates an HTML/JSON validation report.

**Target application:** [Problem Solving Hub — Project 00057, Step 0](https://psbu-pps-dashboard-dev-7018564609060221.1.azure.databricksapps.com/00057/step-0)

---

## What This Validates

| Category | Checks |
|---|---|
| **Navigation** | Problem Solving Hub loads, project name, Step 0 Escalate, Six Key Questions |
| **Part & failure** | PN `6323177`, exhaust gas leak, location D, previous PN `3651060`, location B |
| **Metrics** | MTTF `6635`, fail code `IEEM`, TLH `6`, RPH `2.67`, CPE `$25.60` |
| **Geography** | Mining, Chile, Nevada, Finland, Mante Verde, Elko |
| **History** | PPS `PA482-36774`, PITS `QK526-44817` |
| **Six Key Questions** | Q1–Q6 answers vs expected keywords |
| **Coach feedback** | Confidence ≥ 80%, suggestions (K118, fleet size 44, MTTF) |
| **AI Assistant** | Cracked manifolds, customer reports |
| **UI elements** | Save, Reset, Feedback buttons |

Reference values are defined in [`fixtures/reference-data.json`](fixtures/reference-data.json).

---

## Prerequisites

- **Node.js** 18 or later
- **npm**
- Access to the Problem Solving Hub (Microsoft Entra ID / Cummins credentials)
- Windows, macOS, or Linux

---

## Installation

```bash
git clone https://github.com/vbehera-hcl/KPIT-Cimmunus.git
cd KPIT-Cimmunus
npm install
npx playwright install chromium
```

---

## Configuration

Copy the example environment file and adjust if needed:

```bash
cp .env.example .env
```

| Variable | Default | Description |
|---|---|---|
| `PPS_BASE_URL` | `https://psbu-pps-dashboard-dev-7018564609060221.1.azure.databricksapps.com` | Problem Solving Hub base URL |
| `PPS_PROJECT_ID` | `00057` | Project ID for Exhaust Manifold cracking |
| `PPS_STORAGE_STATE` | `auth/storage-state.json` | Saved browser session after login |

---

## Authentication (Required)

The app uses **Microsoft Entra ID** via Azure Databricks. You must authenticate once before running the full validation.

### Step 1 — Save login session

```bash
npm run test:auth
```

1. A browser window opens.
2. Click **Continue with Microsoft Entra ID**.
3. Sign in with your Cummins credentials.
4. Wait until **Problem Solving Hub** or **Six Key Questions** appears.
5. The session is saved to `auth/storage-state.json`.

> `auth/storage-state.json` is gitignored and must not be committed.

### Step 2 — Run validation

```bash
npm test
```

---

## Running Tests

| Command | Description |
|---|---|
| `npm test` | Run validation (headless Chromium) |
| `npm run test:headed` | Run validation with visible browser |
| `npm run test:auth` | One-time Microsoft Entra ID login setup |
| `npm run test:report` | Run tests and open the HTML report |
| `npm run report` | Open the latest generated report |

---

## Reports

After each run, reports are written to the `reports/` folder:

| File | Description |
|---|---|
| `reports/latest-report.html` | Visual report with pass/fail, screenshots, extracted content |
| `reports/latest-report.json` | Machine-readable validation results |
| `reports/test-run-summary.json` | Test run metadata |
| `reports/screenshots/` | Page screenshots captured during the run |

Open the latest report:

```bash
npm run report
```

### Report statuses

- **PASS** — Check matched expected value
- **FAIL** — Check did not match
- **WARN** — Partial match or content not extracted
- **INFO** — Reference baseline data (shown when auth is missing)

---

## Project Structure

```
KPIT-Cimmunus/
├── tests/
│   ├── exhaust-manifold-issue.spec.ts   # Main validation test
│   └── auth.setup.ts                    # Microsoft Entra ID login setup
├── fixtures/
│   └── reference-data.json              # Expected values from PDF/screenshots
├── utils/
│   ├── page-helpers.ts                  # Page navigation and content extraction
│   ├── report-builder.ts                # HTML + JSON report generator
│   └── custom-reporter.ts               # Console summary reporter
├── scripts/
│   └── open-report.js                   # Opens latest HTML report
├── reports/                             # Generated validation reports
├── playwright.config.ts
├── global-setup.ts
├── package.json
└── .env.example
```

---

## Updating Reference Data

Edit [`fixtures/reference-data.json`](fixtures/reference-data.json) when:

- Project ID or step changes
- PDF metrics are updated (MTTF, fail codes, regions, etc.)
- Six Key Questions expected keywords change
- Coach feedback thresholds change

---

## Troubleshooting

### Login page appears instead of the dashboard

Run authentication setup first:

```bash
npm run test:auth
```

Then re-run `npm test`.

### Test times out

- Confirm you can open the dashboard manually in a browser.
- Re-run `npm run test:auth` if the saved session has expired.
- Use `npm run test:headed` to watch the test in a visible browser.

### Validation failures

- Open `reports/latest-report.html` to see which checks failed.
- Compare extracted content against `fixtures/reference-data.json`.
- Update reference data if the PDF or PPS content has legitimately changed.

---

## Repository

[https://github.com/vbehera-hcl/KPIT-Cimmunus](https://github.com/vbehera-hcl/KPIT-Cimmunus)
