# OpenFn Assessment — Household Eligibility

Identifies SIUBEN households at or below a poverty threshold that are not enrolled in Supérate.

Requires Node.js 18+.

## Install

```bash
npm install
```

## Run

```bash
npm run demo   # stub clients, prints sample result
npm test       # Jest test suite
```

## Client interfaces

Clients are injected so the logic stays independent of HTTP:

```javascript
// SIUBEN
siubenClient.getHouseholds({ page, pageSize, povertyIndexMax })
// → { total, page, page_size, results: [{ cedula, household_id, poverty_index, ... }] }

// Supérate
superateClient.getEnrollmentStatus({ cedula })
// → { cedula, enrollment_status, program_id }
// throws { status: 404 } when cédula is unknown
```

## Usage

```javascript
import { getEligibleNotEnrolledHouseholds } from './src/eligibility.js';

const result = await getEligibleNotEnrolledHouseholds({
  siubenClient,
  superateClient,
  povertyIndexMax: 0.45,
  pageSize: 100, // optional, default 100
});
```

## Result shape

- `eligibleHouseholds` — `not_enrolled` households (includes Supérate enrollment data)
- `skippedHouseholds` — `enrolled` or `pending`, each with a `reason`
- `failedRecords` — households where Supérate failed (non-404), each with an `error`
- `summary` — counts: `totalFetched`, `totalChecked`, `notEnrolled`, `skipped`, `failed`

## Assumptions

- SIUBEN pages are 1-based; each response includes `total` and `results`.
- Supérate signals an unknown cédula via `error.status === 404`.
- Other Supérate errors are collected and processing continues.

## Out of scope

Rate limiting is not implemented here; the design exercise covers Supérate rate limits in production.
