import Link from "next/link";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ClipboardCheck,
  ShieldCheck,
  UserPlus,
  LogIn,
} from "lucide-react";
import { BRANCH_LIST } from "@/lib/branches";
import { getSessionUser } from "@/lib/auth";
import { BranchIcon } from "@/components/BranchIcon";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getSessionUser();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center shadow-sm">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight text-slate-900">
                InspectFlow
              </span>
              <span className="hidden sm:inline-block ml-2 text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                Multi-Branch QA Portal
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <Link
                href={`/branch/${user.branch}`}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition"
              >
                <span>Open {user.username}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition"
                >
                  <LogIn className="w-4 h-4" />
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition shadow-sm"
                >
                  <UserPlus className="w-4 h-4" />
                  Register & Allocate ID
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-slate-200">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              Automated Username Allocation & Branch-Isolated Routing
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-tight">
              Precision Inspections Across{" "}
              <span className="text-sky-400">Four Specialized Branches</span>
            </h1>
            <p className="text-slate-300 text-base sm:text-lg max-w-2xl leading-relaxed">
              Register with your inspection domain, region, and credentials.
              InspectFlow automatically allocates a structured username (like{" "}
              <code className="px-1.5 py-0.5 rounded bg-white/10 text-amber-300 font-mono text-sm">
                FOOD-IN-JD01
              </code>{" "}
              or{" "}
              <code className="px-1.5 py-0.5 rounded bg-white/10 text-rose-300 font-mono text-sm">
                MED-US-AS01
              </code>
              ) and routes you directly to your dedicated branch workspace on
              every sign-in.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm transition shadow-lg shadow-sky-500/20"
              >
                <UserPlus className="w-4 h-4" />
                Register & Get Allocated Username
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold text-sm transition"
              >
                <LogIn className="w-4 h-4" />
                Sign In with Username (or Demo)
              </Link>
            </div>
          </div>

          {/* Username Allocation Visualizer Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-slate-950/70 border border-white/15 p-6 shadow-2xl space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Username Allocation Formula
                </span>
                <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-medium">
                  Auto-Routed
                </span>
              </div>

              <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-center">
                <div className="font-mono text-2xl sm:text-3xl font-bold tracking-wider">
                  <span className="text-amber-400">FOOD</span>
                  <span className="text-slate-500">-</span>
                  <span className="text-sky-400">IN</span>
                  <span className="text-slate-500">-</span>
                  <span className="text-emerald-400">JD</span>
                  <span className="text-violet-400">01</span>
                </div>
                <p className="text-xs text-slate-400 mt-2">
                  Routes automatically to{" "}
                  <span className="text-amber-300 font-mono">
                    /branch/food
                  </span>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-white/5 border border-white/10">
                  <div className="text-amber-400 font-mono font-semibold">
                    BRANCH PREFIX
                  </div>
                  <div className="text-slate-300 mt-1">
                    GEN · FOOD · AGRI · MED
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-white/5 border border-white/10">
                  <div className="text-sky-400 font-mono font-semibold">
                    REGION CODE
                  </div>
                  <div className="text-slate-300 mt-1">
                    IN · US · EU · UK · APAC · ME
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-white/5 border border-white/10">
                  <div className="text-emerald-400 font-mono font-semibold">
                    INITIALS
                  </div>
                  <div className="text-slate-300 mt-1">
                    Derived from Full Name
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-white/5 border border-white/10">
                  <div className="text-violet-400 font-mono font-semibold">
                    SEQUENCE ID
                  </div>
                  <div className="text-slate-300 mt-1">
                    Collision-safe 01, 02...
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Four Branches Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">
              Inspection Branches & Regulatory Standards
            </h2>
            <p className="text-slate-600 mt-1 text-sm sm:text-base">
              Each branch maintains isolated checklists, supervisor approval
              queues, certificates, and audit trails.
            </p>
          </div>
          <Link
            href="/register"
            className="text-sm font-semibold text-slate-900 hover:text-sky-700 inline-flex items-center gap-1"
          >
            Register for a branch <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
          {BRANCH_LIST.map((branch) => (
            <div
              key={branch.slug}
              className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center border ${branch.theme.badge}`}
                  >
                    <BranchIcon slug={branch.slug} className="w-5 h-5" />
                  </div>
                  <span
                    className={`font-mono text-xs font-bold px-2.5 py-1 rounded-full border ${branch.theme.badge}`}
                  >
                    {branch.prefix}-*
                  </span>
                </div>

                <h3 className="font-bold text-slate-900 text-lg">
                  {branch.shortName}
                </h3>
                <p className="text-xs font-medium text-slate-500 mt-0.5">
                  {branch.tagline}
                </p>
                <p className="text-sm text-slate-600 mt-3 leading-relaxed">
                  {branch.description}
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {branch.standards.slice(0, 3).map((std) => (
                    <span
                      key={std}
                      className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700"
                    >
                      {std}
                    </span>
                  ))}
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Route:</span>
                  <code className="font-mono font-semibold text-slate-700">
                    /branch/{branch.slug}
                  </code>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Workflow Capabilities Strip */}
      <section className="bg-white border-t border-slate-200 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid md:grid-cols-3 gap-6">
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200">
            <ClipboardCheck className="w-6 h-6 text-sky-600 mb-3" />
            <h3 className="font-semibold text-slate-900">
              Domain-Specific Checklists
            </h3>
            <p className="text-sm text-slate-600 mt-1">
              Severity-weighted checkpoints with numeric thresholds (cold-chain
              °C, ATP RLU, grain moisture %, cleanroom Pa) and live score
              calculation.
            </p>
          </div>
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200">
            <ShieldCheck className="w-6 h-6 text-emerald-600 mb-3" />
            <h3 className="font-semibold text-slate-900">
              Supervisor Review & Approval
            </h3>
            <p className="text-sm text-slate-600 mt-1">
              Dedicated branch review queue where supervisors approve reports,
              request inspector revisions with notes, or reject non-compliant
              lots.
            </p>
          </div>
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200">
            <Award className="w-6 h-6 text-amber-600 mb-3" />
            <h3 className="font-semibold text-slate-900">
              Certificates & Audit Trail
            </h3>
            <p className="text-sm text-slate-600 mt-1">
              Approved reports issue verifiable certificate numbers with
              print/PDF export and an immutable SQLite audit log for every
              action.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
