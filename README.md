# Mini-project — InspectFlow (Multi-Branch Regulatory & Quality Inspection Portal)

A full-stack Next.js (App Router, TypeScript, Tailwind CSS) and SQLite web application for managing inspections across four specialized branches:

- **General Goods** (`GEN-*` -> `/branch/general`)
- **Food & Beverage** (`FOOD-*` -> `/branch/food`)
- **Agricultural** (`AGRI-*` -> `/branch/agricultural`)
- **Medical & Pharma** (`MED-*` -> `/branch/medical`)

## Key Features

- **Automated Username Allocation**: Registration fields (`branch`, `region`, `fullName`) deterministically allocate a collision-safe username (`{BRANCH}-{REGION}-{INITIALS}{SEQ}`, e.g., `FOOD-IN-JD01`, `MED-US-AS01`).
- **Username-Based Branch Routing & Isolation**: Signing in automatically routes each user to their assigned branch dashboard and prevents cross-branch access.
- **Domain-Specific Checklists**: Severity-weighted checkpoints (`critical`, `major`, `minor`), numeric measurement inputs, and live compliance scoring.
- **Supervisor Review Workflow**: Branch supervisors can approve (issuing a unique Certificate ID), request revisions with comments, or reject submitted reports.
- **Printable PDF Certificates & Audit Trail**: Approved reports generate printable compliance certificates and log every action in an immutable audit trail.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. On first run, the app creates and seeds `data/inspectflow.db` with 8 demo accounts (1 Inspector and 1 Supervisor per branch; password `Password123!`).

## Deploying to Vercel

1. Push this repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com/new) (Next.js framework preset is auto-detected).
3. Add an environment variable in Vercel Project Settings:
   - `INSPECTFLOW_SECRET`: a strong random string for signing session cookies.
4. Deploy.

> **Database Note on Vercel**: When `VERCEL` is set, SQLite falls back to `/tmp/inspectflow-data/inspectflow.db` so serverless functions run without read-only filesystem errors. Data in `/tmp` is ephemeral across cold starts; for permanent cloud persistence, switch the database layer in `src/lib/db.ts` to a hosted database such as Turso (`@libsql/client`) or Neon Postgres.
