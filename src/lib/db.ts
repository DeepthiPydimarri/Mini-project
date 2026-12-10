import fs from "fs";
import os from "os";
import path from "path";
import type { BindParams, Database as SqlJsDatabase, SqlValue } from "sql.js";
import initSqlJs from "sql.js/dist/sql-wasm-inline.js";
import { BRANCHES, type BranchSlug } from "./branches";
import { hashPassword, sessionSecret, verifyPassword, type SessionUser, type UserRole } from "./auth";
import { buildUsernamePrefix, formatAllocatedUsername } from "./username";

export interface UserRow {
  id: number;
  username: string;
  full_name: string;
  email: string;
  password_hash: string;
  branch: BranchSlug;
  region: string;
  role: UserRole;
  organization: string;
  license_number: string;
  created_at: string;
}

export type InspectionStatus =
  | "draft"
  | "submitted"
  | "revision_requested"
  | "approved"
  | "rejected";

export type InspectionRecommendation = "pass" | "conditional" | "fail";

export interface ChecklistResponseItem {
  id: string;
  section: string;
  title: string;
  severity: "critical" | "major" | "minor";
  result: "pass" | "fail" | "na";
  measurementValue: string;
  measurementUnit?: string;
  notes: string;
}

export interface InspectionRow {
  id: number;
  inspection_code: string;
  branch: BranchSlug;
  facility_name: string;
  facility_location: string;
  batch_number: string;
  inspection_date: string;
  status: InspectionStatus;
  overall_score: number;
  recommendation: InspectionRecommendation;
  checklist_json: string;
  inspector_notes: string;
  inspector_username: string;
  inspector_name: string;
  supervisor_username: string | null;
  supervisor_name: string | null;
  review_comments: string | null;
  certificate_number: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuditLogRow {
  id: number;
  branch: BranchSlug;
  inspection_id: number | null;
  inspection_code: string | null;
  actor_username: string;
  actor_role: string;
  action: string;
  details: string;
  created_at: string;
}

export interface DbStatement {
  get: (...args: unknown[]) => unknown;
  all: (...args: unknown[]) => unknown[];
  run: (...args: unknown[]) => { lastInsertRowid: number };
}

export interface DbClient {
  exec: (sql: string) => void;
  prepare: (sql: string) => DbStatement;
  transaction: <T>(fn: () => T) => () => T;
}

function normalizeBindParams(args: unknown[]): BindParams | undefined {
  if (args.length === 0) return undefined;
  if (
    args.length === 1 &&
    args[0] !== null &&
    typeof args[0] === "object" &&
    !Array.isArray(args[0])
  ) {
    const record = args[0] as Record<string, unknown>;
    const mapped: Record<string, SqlValue> = {};
    for (const [key, val] of Object.entries(record)) {
      const paramKey =
        key.startsWith("@") || key.startsWith(":") || key.startsWith("$")
          ? key
          : `@${key}`;
      mapped[paramKey] = (val === undefined ? null : val) as SqlValue;
    }
    return mapped;
  }
  return args.map((val) => (val === undefined ? null : val) as SqlValue);
}

function createDbClient(rawDb: SqlJsDatabase, dbPath: string): DbClient {
  let inTransaction = false;

  const persist = () => {
    if (inTransaction) return;
    const data = rawDb.export();
    fs.writeFileSync(dbPath, Buffer.from(data));
  };

  return {
    exec(sql: string) {
      rawDb.exec(sql);
      persist();
    },
    prepare(sql: string): DbStatement {
      return {
        get(...args: unknown[]) {
          const stmt = rawDb.prepare(sql);
          try {
            const params = normalizeBindParams(args);
            if (params !== undefined) stmt.bind(params);
            if (!stmt.step()) return undefined;
            return stmt.getAsObject();
          } finally {
            stmt.free();
          }
        },
        all(...args: unknown[]) {
          const stmt = rawDb.prepare(sql);
          try {
            const params = normalizeBindParams(args);
            if (params !== undefined) stmt.bind(params);
            const rows: unknown[] = [];
            while (stmt.step()) {
              rows.push(stmt.getAsObject());
            }
            return rows;
          } finally {
            stmt.free();
          }
        },
        run(...args: unknown[]) {
          const stmt = rawDb.prepare(sql);
          try {
            const params = normalizeBindParams(args);
            if (params !== undefined) stmt.bind(params);
            stmt.step();
          } finally {
            stmt.free();
          }
          const idRes = rawDb.exec("SELECT last_insert_rowid()");
          const lastInsertRowid = Number(idRes[0]?.values?.[0]?.[0] ?? 0);
          persist();
          return { lastInsertRowid };
        },
      };
    },
    transaction<T>(fn: () => T): () => T {
      return () => {
        if (inTransaction) {
          return fn();
        }
        inTransaction = true;
        rawDb.exec("BEGIN");
        try {
          const result = fn();
          rawDb.exec("COMMIT");
          inTransaction = false;
          persist();
          return result;
        } catch (err) {
          try {
            rawDb.exec("ROLLBACK");
          } catch {
            // ignore rollback errors if transaction already closed
          }
          inTransaction = false;
          throw err;
        }
      };
    },
  };
}

const globalForDb = globalThis as unknown as {
  __inspectFlowDbPromise?: Promise<DbClient>;
};

function initializeSchema(db: DbClient) {
  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      branch TEXT NOT NULL CHECK(branch IN ('general', 'food', 'agricultural', 'medical')),
      region TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('inspector', 'supervisor')),
      organization TEXT NOT NULL,
      license_number TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inspections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      inspection_code TEXT UNIQUE NOT NULL,
      branch TEXT NOT NULL CHECK(branch IN ('general', 'food', 'agricultural', 'medical')),
      facility_name TEXT NOT NULL,
      facility_location TEXT NOT NULL,
      batch_number TEXT NOT NULL,
      inspection_date TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('draft', 'submitted', 'revision_requested', 'approved', 'rejected')),
      overall_score INTEGER NOT NULL,
      recommendation TEXT NOT NULL CHECK(recommendation IN ('pass', 'conditional', 'fail')),
      checklist_json TEXT NOT NULL,
      inspector_notes TEXT NOT NULL,
      inspector_username TEXT NOT NULL,
      inspector_name TEXT NOT NULL,
      supervisor_username TEXT,
      supervisor_name TEXT,
      review_comments TEXT,
      certificate_number TEXT UNIQUE,
      reviewed_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      branch TEXT NOT NULL CHECK(branch IN ('general', 'food', 'agricultural', 'medical')),
      inspection_id INTEGER,
      inspection_code TEXT,
      actor_username TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_users_branch ON users(branch);
    CREATE INDEX IF NOT EXISTS idx_inspections_branch ON inspections(branch);
    CREATE INDEX IF NOT EXISTS idx_inspections_status ON inspections(status);
    CREATE INDEX IF NOT EXISTS idx_audit_branch ON audit_logs(branch);
  `);
}

function seedIfEmpty(db: DbClient) {
  const countRow = db
    .prepare("SELECT COUNT(*) as count FROM users")
    .get() as { count: number };

  const now = new Date().toISOString();

  const seedUsers: Array<{
    username: string;
    fullName: string;
    email: string;
    branch: BranchSlug;
    region: string;
    role: UserRole;
    organization: string;
    licenseNumber: string;
  }> = [
    {
      username: "FOOD-IN-JD01",
      fullName: "John Doe",
      email: "john.doe@food.inspectflow.local",
      branch: "food",
      region: "IN",
      role: "inspector",
      organization: "National Food Safety Bureau",
      licenseNumber: "FSSAI-INS-8821",
    },
    {
      username: "FOOD-IN-SM01",
      fullName: "Sunita Menon",
      email: "sunita.menon@food.inspectflow.local",
      branch: "food",
      region: "IN",
      role: "supervisor",
      organization: "National Food Safety Bureau",
      licenseNumber: "FSSAI-SUP-1042",
    },
    {
      username: "MED-US-AS01",
      fullName: "Aria Sterling",
      email: "aria.sterling@med.inspectflow.local",
      branch: "medical",
      region: "US",
      role: "inspector",
      organization: "MedCert Regulatory Group",
      licenseNumber: "MDR-INS-4410",
    },
    {
      username: "MED-US-DR01",
      fullName: "David Ross",
      email: "david.ross@med.inspectflow.local",
      branch: "medical",
      region: "US",
      role: "supervisor",
      organization: "MedCert Regulatory Group",
      licenseNumber: "MDR-SUP-2090",
    },
    {
      username: "AGRI-IN-RK01",
      fullName: "Rohan Kulkarni",
      email: "rohan.kulkarni@agri.inspectflow.local",
      branch: "agricultural",
      region: "IN",
      role: "inspector",
      organization: "AgriGrade Phytosanitary Wing",
      licenseNumber: "AGP-INS-3319",
    },
    {
      username: "AGRI-IN-PV01",
      fullName: "Priya Verma",
      email: "priya.verma@agri.inspectflow.local",
      branch: "agricultural",
      region: "IN",
      role: "supervisor",
      organization: "AgriGrade Phytosanitary Wing",
      licenseNumber: "AGP-SUP-0714",
    },
    {
      username: "GEN-EU-KL01",
      fullName: "Klaus Weber",
      email: "klaus.weber@gen.inspectflow.local",
      branch: "general",
      region: "EU",
      role: "inspector",
      organization: "EuroGoods Conformity Labs",
      licenseNumber: "ISO-INS-6105",
    },
    {
      username: "GEN-EU-MR01",
      fullName: "Maria Richter",
      email: "maria.richter@gen.inspectflow.local",
      branch: "general",
      region: "EU",
      role: "supervisor",
      organization: "EuroGoods Conformity Labs",
      licenseNumber: "ISO-SUP-0950",
    },
  ];

  if (process.env.NODE_ENV !== "development" || process.env.INSPECTFLOW_DEMO !== "1") {
    for (const demo of seedUsers) {
      const account = db.prepare("SELECT * FROM users WHERE username = ? AND email = ?")
        .get(demo.username, demo.email) as UserRow | undefined;
      if (account && verifyPassword("Password123!", account.password_hash)) {
        db.prepare("UPDATE users SET password_hash = '' WHERE id = ?").run(account.id);
      }
    }
    return;
  }
  if (countRow.count > 0) return;
  const demoPasswordHash = hashPassword("Password123!");
  const insertUser = db.prepare(`
    INSERT INTO users (username, full_name, email, password_hash, branch, region, role, organization, license_number, created_at)
    VALUES (@username, @fullName, @email, @passwordHash, @branch, @region, @role, @organization, @licenseNumber, @createdAt)
  `);

  const insertAudit = db.prepare(`
    INSERT INTO audit_logs (branch, inspection_id, inspection_code, actor_username, actor_role, action, details, created_at)
    VALUES (@branch, @inspectionId, @inspectionCode, @actorUsername, @actorRole, @action, @details, @createdAt)
  `);

  const insertInspection = db.prepare(`
    INSERT INTO inspections (
      inspection_code, branch, facility_name, facility_location, batch_number, inspection_date,
      status, overall_score, recommendation, checklist_json, inspector_notes,
      inspector_username, inspector_name, supervisor_username, supervisor_name,
      review_comments, certificate_number, reviewed_at, created_at, updated_at
    ) VALUES (
      @inspectionCode, @branch, @facilityName, @facilityLocation, @batchNumber, @inspectionDate,
      @status, @overallScore, @recommendation, @checklistJson, @inspectorNotes,
      @inspectorUsername, @inspectorName, @supervisorUsername, @supervisorName,
      @reviewComments, @certificateNumber, @reviewedAt, @createdAt, @updatedAt
    )
  `);

  const seedTx = db.transaction(() => {
    for (const u of seedUsers) {
      insertUser.run({
        ...u,
        passwordHash: demoPasswordHash,
        createdAt: now,
      });
      insertAudit.run({
        branch: u.branch,
        inspectionId: null,
        inspectionCode: null,
        actorUsername: u.username,
        actorRole: u.role,
        action: "USER_REGISTERED",
        details: `Allocated username ${u.username} from branch=${u.branch.toUpperCase()}, region=${u.region}, name="${u.fullName}".`,
        createdAt: now,
      });
    }

    const buildChecklist = (
      branch: BranchSlug,
      overrides: Record<string, { result: "pass" | "fail" | "na"; value: string; notes: string }>
    ): ChecklistResponseItem[] =>
      BRANCHES[branch].checklist.map((item) => {
        const ov = overrides[item.id];
        return {
          id: item.id,
          section: item.section,
          title: item.title,
          severity: item.severity,
          result: ov?.result ?? "pass",
          measurementValue: ov?.value ?? "",
          measurementUnit: item.measurementUnit,
          notes: ov?.notes ?? "Verified compliant during site inspection.",
        };
      });

    const sampleInspections = [
      {
        inspectionCode: "INSP-FOOD-2026-0001",
        branch: "food" as BranchSlug,
        facilityName: "FreshCold Dairy & Logistics Hub",
        facilityLocation: "Bengaluru, KA (Zone 4)",
        batchNumber: "LOT-DAIRY-2612A",
        inspectionDate: "2026-12-05",
        status: "approved" as InspectionStatus,
        overallScore: 100,
        recommendation: "pass" as InspectionRecommendation,
        checklistJson: JSON.stringify(
          buildChecklist("food", {
            "food-1": { result: "pass", value: "2.4", notes: "All 4 chillers calibrated and logged." },
            "food-2": { result: "pass", value: "92", notes: "ATP swabs well below 150 RLU limit." },
          })
        ),
        inspectorNotes: "Cold-chain integrity and CIP sanitation logs fully compliant.",
        inspectorUsername: "FOOD-IN-JD01",
        inspectorName: "John Doe",
        supervisorUsername: "FOOD-IN-SM01",
        supervisorName: "Sunita Menon",
        reviewComments: "All critical control points verified. Approved for certificate issuance.",
        certificateNumber: "CERT-FOOD-2026-0001",
        reviewedAt: now,
      },
      {
        inspectionCode: "INSP-FOOD-2026-0002",
        branch: "food" as BranchSlug,
        facilityName: "SpiceRoute Ready-Meals Plant",
        facilityLocation: "Hyderabad, TS",
        batchNumber: "BATCH-SR-8891",
        inspectionDate: "2026-12-06",
        status: "submitted" as InspectionStatus,
        overallScore: 80,
        recommendation: "conditional" as InspectionRecommendation,
        checklistJson: JSON.stringify(
          buildChecklist("food", {
            "food-1": { result: "pass", value: "3.1", notes: "Blast chiller holding steady." },
            "food-2": { result: "pass", value: "118", notes: "Line 2 sanitized prior to shift." },
            "food-5": { result: "fail", value: "", notes: "Loading bay #3 air-curtain seal needs replacement." },
          })
        ),
        inspectorNotes: "Minor facility air-curtain maintenance flagged; food zones clean.",
        inspectorUsername: "FOOD-IN-JD01",
        inspectorName: "John Doe",
        supervisorUsername: null,
        supervisorName: null,
        reviewComments: null,
        certificateNumber: null,
        reviewedAt: null,
      },
      {
        inspectionCode: "INSP-MED-2026-0001",
        branch: "medical" as BranchSlug,
        facilityName: "BioVax Sterile Fill Facility",
        facilityLocation: "Boston, MA",
        batchNumber: "UDI-BVX-9042",
        inspectionDate: "2026-12-04",
        status: "approved" as InspectionStatus,
        overallScore: 100,
        recommendation: "pass" as InspectionRecommendation,
        checklistJson: JSON.stringify(
          buildChecklist("medical", {
            "med-1": { result: "pass", value: "18.5", notes: "ISO Class 5 cascade verified." },
            "med-2": { result: "pass", value: "4.2", notes: "Zero excursion events over 72h." },
          })
        ),
        inspectorNotes: "UDI serialization and cleanroom HEPA differential pressures exceed spec.",
        inspectorUsername: "MED-US-AS01",
        inspectorName: "Aria Sterling",
        supervisorUsername: "MED-US-DR01",
        supervisorName: "David Ross",
        reviewComments: "GMP / ISO 13485 compliance confirmed. Cleared for clinical distribution.",
        certificateNumber: "CERT-MED-2026-0001",
        reviewedAt: now,
      },
      {
        inspectionCode: "INSP-MED-2026-0002",
        branch: "medical" as BranchSlug,
        facilityName: "PulseCare Diagnostic Kits Unit",
        facilityLocation: "Newark, NJ",
        batchNumber: "LOT-PCD-3120",
        inspectionDate: "2026-12-06",
        status: "submitted" as InspectionStatus,
        overallScore: 100,
        recommendation: "pass" as InspectionRecommendation,
        checklistJson: JSON.stringify(
          buildChecklist("medical", {
            "med-1": { result: "pass", value: "16.2", notes: "Cleanroom pressure nominal." },
            "med-2": { result: "pass", value: "5.1", notes: "Validated thermal shippers." },
          })
        ),
        inspectorNotes: "Ready for supervisor sign-off.",
        inspectorUsername: "MED-US-AS01",
        inspectorName: "Aria Sterling",
        supervisorUsername: null,
        supervisorName: null,
        reviewComments: null,
        certificateNumber: null,
        reviewedAt: null,
      },
      {
        inspectionCode: "INSP-AGRI-2026-0001",
        branch: "agricultural" as BranchSlug,
        facilityName: "Deccan Grain Export Silos",
        facilityLocation: "Pune, MH",
        batchNumber: "HARV-WH-2609",
        inspectionDate: "2026-12-05",
        status: "approved" as InspectionStatus,
        overallScore: 100,
        recommendation: "pass" as InspectionRecommendation,
        checklistJson: JSON.stringify(
          buildChecklist("agricultural", {
            "agri-1": { result: "pass", value: "11.8", notes: "Composite silo moisture 11.8%." },
            "agri-3": { result: "pass", value: "3.2", notes: "Aflatoxin 3.2 ppb (< 10 ppb threshold)." },
            "agri-4": { result: "pass", value: "0.4", notes: "Foreign matter 0.4%." },
          })
        ),
        inspectorNotes: "Export-grade wheat lot passes phytosanitary and MRL thresholds.",
        inspectorUsername: "AGRI-IN-RK01",
        inspectorName: "Rohan Kulkarni",
        supervisorUsername: "AGRI-IN-PV01",
        supervisorName: "Priya Verma",
        reviewComments: "Phytosanitary export certificate approved.",
        certificateNumber: "CERT-AGRI-2026-0001",
        reviewedAt: now,
      },
      {
        inspectionCode: "INSP-GEN-2026-0001",
        branch: "general" as BranchSlug,
        facilityName: "RheinTech Consumer Appliances",
        facilityLocation: "Stuttgart, DE",
        batchNumber: "SKU-RT-4400B",
        inspectionDate: "2026-12-05",
        status: "approved" as InspectionStatus,
        overallScore: 100,
        recommendation: "pass" as InspectionRecommendation,
        checklistJson: JSON.stringify(
          buildChecklist("general", {
            "gen-1": { result: "pass", value: "0.8", notes: "AQL 0.8% within 1.5% limit." },
            "gen-3": { result: "pass", value: "0.2", notes: "Tolerance within +/- 0.2 mm." },
            "gen-4": { result: "pass", value: "32", notes: "32/32 sampled units passed." },
          })
        ),
        inspectorNotes: "CE markings, drop-test cartons, and electrical safety verified.",
        inspectorUsername: "GEN-EU-KL01",
        inspectorName: "Klaus Weber",
        supervisorUsername: "GEN-EU-MR01",
        supervisorName: "Maria Richter",
        reviewComments: "Pre-shipment release approved.",
        certificateNumber: "CERT-GEN-2026-0001",
        reviewedAt: now,
      },
    ];

    for (const insp of sampleInspections) {
      const info = insertInspection.run({
        ...insp,
        createdAt: now,
        updatedAt: now,
      });
      const inspectionId = Number(info.lastInsertRowid);
      insertAudit.run({
        branch: insp.branch,
        inspectionId,
        inspectionCode: insp.inspectionCode,
        actorUsername: insp.inspectorUsername,
        actorRole: "inspector",
        action: "INSPECTION_SUBMITTED",
        details: `Submitted ${insp.inspectionCode} for ${insp.facilityName} (Score: ${insp.overallScore}%).`,
        createdAt: now,
      });
      if (insp.status === "approved" && insp.supervisorUsername) {
        insertAudit.run({
          branch: insp.branch,
          inspectionId,
          inspectionCode: insp.inspectionCode,
          actorUsername: insp.supervisorUsername,
          actorRole: "supervisor",
          action: "INSPECTION_APPROVED",
          details: `Approved ${insp.inspectionCode} and issued certificate ${insp.certificateNumber}.`,
          createdAt: now,
        });
      }
    }
  });

  seedTx();
}

export async function getDb(): Promise<DbClient> {
  sessionSecret();
  if (globalForDb.__inspectFlowDbPromise) {
    return globalForDb.__inspectFlowDbPromise;
  }

  globalForDb.__inspectFlowDbPromise = (async () => {
    const dataDir = process.env.VERCEL
      ? path.join(os.tmpdir(), "inspectflow-data")
      : path.join(process.cwd(), "data");
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    const dbPath = path.join(dataDir, "inspectflow.db");
    const SQL = await initSqlJs();
    const existingBuffer = fs.existsSync(dbPath)
      ? fs.readFileSync(dbPath)
      : undefined;
    const rawDb = existingBuffer
      ? new SQL.Database(existingBuffer)
      : new SQL.Database();

    const db = createDbClient(rawDb, dbPath);
    initializeSchema(db);
    seedIfEmpty(db);
    return db;
  })();

  return globalForDb.__inspectFlowDbPromise;
}

export function toSessionUser(row: UserRow): SessionUser {
  return {
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    email: row.email,
    branch: row.branch,
    region: row.region,
    role: row.role,
    organization: row.organization,
    licenseNumber: row.license_number,
  };
}

/**
 * Allocates the next unique username for the given registration fields.
 * Example: ("food", "IN", "John Doe") -> "FOOD-IN-JD02" if "FOOD-IN-JD01" exists.
 */
export function allocateNextUsername(
  db: DbClient,
  branch: BranchSlug,
  region: string,
  fullName: string
): string {
  const stem = buildUsernamePrefix(branch, region, fullName);
  const existing = db
    .prepare("SELECT username FROM users WHERE username LIKE ?")
    .all(`${stem}%`) as Array<{ username: string }>;

  const taken = new Set(existing.map((r) => r.username.toUpperCase()));
  let seq = 1;
  while (taken.has(formatAllocatedUsername(stem, seq))) {
    seq += 1;
  }
  return formatAllocatedUsername(stem, seq);
}

/**
 * Generates the next unique inspection code for a branch, e.g. INSP-FOOD-2026-0003.
 */
export function allocateInspectionCode(
  db: DbClient,
  branch: BranchSlug
): string {
  const prefix = BRANCHES[branch].prefix;
  const year = new Date().getFullYear();
  const stem = `INSP-${prefix}-${year}-`;
  const row = db
    .prepare("SELECT COUNT(*) as count FROM inspections WHERE branch = ?")
    .get(branch) as { count: number };
  let seq = row.count + 1;
  let candidate = `${stem}${String(seq).padStart(4, "0")}`;
  while (
    db
      .prepare("SELECT 1 FROM inspections WHERE inspection_code = ?")
      .get(candidate)
  ) {
    seq += 1;
    candidate = `${stem}${String(seq).padStart(4, "0")}`;
  }
  return candidate;
}

/**
 * Generates a unique certificate number on supervisor approval, e.g. CERT-FOOD-2026-0002.
 */
export function allocateCertificateNumber(
  db: DbClient,
  branch: BranchSlug
): string {
  const prefix = BRANCHES[branch].prefix;
  const year = new Date().getFullYear();
  const stem = `CERT-${prefix}-${year}-`;
  const row = db
    .prepare(
      "SELECT COUNT(*) as count FROM inspections WHERE branch = ? AND certificate_number IS NOT NULL"
    )
    .get(branch) as { count: number };
  let seq = row.count + 1;
  let candidate = `${stem}${String(seq).padStart(4, "0")}`;
  while (
    db
      .prepare("SELECT 1 FROM inspections WHERE certificate_number = ?")
      .get(candidate)
  ) {
    seq += 1;
    candidate = `${stem}${String(seq).padStart(4, "0")}`;
  }
  return candidate;
}

export function recordAuditLog(
  db: DbClient,
  params: {
    branch: BranchSlug;
    inspectionId?: number | null;
    inspectionCode?: string | null;
    actorUsername: string;
    actorRole: string;
    action: string;
    details: string;
  }
) {
  db.prepare(
    `INSERT INTO audit_logs (branch, inspection_id, inspection_code, actor_username, actor_role, action, details, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    params.branch,
    params.inspectionId ?? null,
    params.inspectionCode ?? null,
    params.actorUsername,
    params.actorRole,
    params.action,
    params.details,
    new Date().toISOString()
  );
}
