# Mini-project — InspectFlow (Multi-Branch Regulatory & Quality Inspection Portal)

A full-stack Next.js (App Router, TypeScript, Tailwind CSS) and Cloud Firestore web application for managing inspections across four specialized branches:

- **General Goods** (`GEN-*` -> `/branch/general`)
- **Food & Beverage** (`FOOD-*` -> `/branch/food`)
- **Agricultural** (`AGRI-*` -> `/branch/agricultural`)
- **Medical & Pharma** (`MED-*` -> `/branch/medical`)

## Key Features

- **Automated Username Allocation**: Registration fields (`branch`, `region`, `fullName`) deterministically allocate a collision-safe username (`{BRANCH}-{REGION}-{INITIALS}{SEQ}`, e.g., `FOOD-IN-JD01`, `MED-US-AS01`).
- **Username-Based Branch Routing & Isolation**: Signing in automatically routes each user to their assigned branch dashboard and prevents cross-branch access.
- **Domain-Specific Checklists**: Severity-weighted checkpoints (`critical`, `major`, `minor`), numeric measurement inputs, and live compliance scoring.
- **Supervisor Review Workflow**: Branch supervisors can approve (issuing a unique Certificate ID), request revisions with comments, or reject submitted reports.
- **Printable PDF Certificates & Audit Trail**: Approved reports generate printable compliance certificates and log every action in an audit trail.

## Local development

Use Node.js 24.12 or newer in the 24.x release line. Run `npm ci` and create
`.env.local` beside package.json. For example, on Windows:

```dotenv
FIREBASE_PROJECT_ID=your-project-id
GOOGLE_APPLICATION_CREDENTIALS=C:/Users/your-name/FirebaseKeys/inspectflow.json
INSPECTFLOW_SECRET=replace-with-a-random-secret
```

Generate a secret with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`.
Keep the JSON key outside the repository. Use the default Firestore database
with direct client reads and writes denied. The server uses Firebase Admin.
Do not use NEXT_PUBLIC_ for credentials. Use a separate project for development
if you need to keep real records isolated.

Run `npm run dev` and visit http://localhost:3000/register. Registration writes to
the configured database. Save the assigned username for future sign-ins.
All new users start as Inspectors. Registration confirms their starting role.
The branch header displays their current role on each dashboard load.
Supervisors can review reports submitted by other users.

Branch Admin is a separate permission. To provision the first admin for a
branch, verify the account and set the boolean field `is_branch_admin` to true
on its Firestore `users/{username}` document. Set it to false to revoke access.
After refreshing the dashboard, admins can open **Manage Roles** and confirm a
change between Inspector and Supervisor for another user in their branch.
Changes are logged and take effect on the next request. Affected users can
refresh the page to see their new role without signing out.

## Storage

- `users/{username}` contains profiles and password hashes. `emails/{digest}`
  reserves normalized email addresses in the registration transaction.
- `inspections/{id}` holds each report and its review and certificate details.
- `branches/{branch}/audit_logs/{id}` stores branch events. The dashboard shows the latest 100.
- `counters` allocates usernames and sequential IDs. Keep counters and email
  reservations intact. Do not manually create reports or users.

The Firestore release invalidates older sessions. It does not import SQLite
data or seed demo passwords. Back up existing data before switching an older
installation. The dashboard loads all reports and users in a branch and is
intended for small datasets.

## Integration tests

Run a local Firestore emulator on 127.0.0.1:8080, for example with
`firebase emulators:start --only firestore --project demo-inspectflow`
from a directory configured for the emulator. Then run `npm run build`
and `node tests/firestore.mjs`. The test uses the local emulator with a
demo project ID and starts its own Next.js server on a temporary port.

## Vercel

1. Run `npm run build` and the emulator test before merging to main.
2. Import the GitHub repository into Vercel using the Next.js preset and Node 24.x.
3. Set server-only environment variables before deploying:
   - `FIREBASE_PROJECT_ID` from the Firebase project.
   - `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY` from the service account
     JSON fields `client_email` and `private_key`. The key accepts real line breaks
     or literal `\\n`. Omit surrounding JSON quotes.
   - `INSPECTFLOW_SECRET` generated independently for production.
4. Leave GOOGLE_APPLICATION_CREDENTIALS and FIRESTORE_EMULATOR_HOST unset on
   Vercel. Keep preview credentials separate. Deploy and verify login and branch
   access. Redeploy after changing environment variables.
