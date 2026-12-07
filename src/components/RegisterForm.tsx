"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from "lucide-react";
import {
  BRANCH_LIST,
  BRANCHES,
  SUPPORTED_REGIONS,
  type BranchSlug,
} from "@/lib/branches";
import { buildPreviewUsername, extractInitials } from "@/lib/username";
import { BranchIcon } from "./BranchIcon";

export function RegisterForm() {
  const router = useRouter();

  const [branch, setBranch] = useState<BranchSlug>("food");
  const [region, setRegion] = useState<string>("IN");
  const [fullName, setFullName] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [role, setRole] = useState<"inspector" | "supervisor">("inspector");
  const [organization, setOrganization] = useState<string>("");
  const [licenseNumber, setLicenseNumber] = useState<string>("");
  const [password, setPassword] = useState<string>("");

  const [livePreview, setLivePreview] = useState<string>("FOOD-IN-US01");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [allocatedResult, setAllocatedResult] = useState<{
    username: string;
    redirectTo: string;
    branchName: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const localFallback = buildPreviewUsername(
      branch,
      region,
      fullName || "User"
    );
    setLivePreview(localFallback);

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          branch,
          region,
          fullName: fullName || "User",
        });
        const res = await fetch(`/api/username-preview?${params.toString()}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          if (data.previewUsername) {
            setLivePreview(data.previewUsername);
          }
        }
      } catch {
        // Ignore aborted preview fetches
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [branch, region, fullName]);

  const selectedBranch = BRANCHES[branch];
  const initials = extractInitials(fullName || "User");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          password,
          branch,
          region,
          role,
          organization,
          licenseNumber,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed.");
        setSubmitting(false);
        return;
      }

      setAllocatedResult({
        username: data.allocatedUsername,
        redirectTo: data.redirectTo,
        branchName: selectedBranch.name,
      });
    } catch {
      setError("Network error while registering. Please try again.");
      setSubmitting(false);
    }
  }

  async function handleCopy() {
    if (!allocatedResult) return;
    await navigator.clipboard.writeText(allocatedResult.username);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (allocatedResult) {
    return (
      <div className="max-w-xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-lg p-8 text-center space-y-6">
        <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            Username Allocated & Account Ready
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Your registration fields generated a unique, branch-bound username.
            Sign in with this username anytime to be routed directly to{" "}
            <span className="font-semibold text-slate-900">
              {allocatedResult.branchName}
            </span>
            .
          </p>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 text-white space-y-2">
          <div className="text-xs uppercase tracking-wider text-slate-400">
            Your Allocated Username
          </div>
          <div className="flex items-center justify-center gap-3">
            <span className="font-mono text-2xl sm:text-3xl font-bold tracking-wider text-sky-300">
              {allocatedResult.username}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 transition"
              title="Copy username"
            >
              {copied ? (
                <Check className="w-4 h-4 text-emerald-400" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          </div>
          <div className="text-xs text-slate-400">
            Assigned Route:{" "}
            <code className="text-emerald-300 font-mono">
              {allocatedResult.redirectTo}
            </code>
          </div>
        </div>

        <button
          type="button"
          onClick={() => router.push(allocatedResult.redirectTo)}
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm transition shadow-sm"
        >
          <span>Enter {allocatedResult.branchName} Dashboard</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="grid lg:grid-cols-12 gap-8 items-start">
      {/* Registration Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6"
      >
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Inspector & Supervisor Registration
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Enter your inspection domain, region, and personal details. Your
            branch-routed username is allocated automatically.
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
            {error}
          </div>
        )}

        {/* Branch Selector */}
        <div className="space-y-2">
          <label className="block text-sm font-semibold text-slate-800">
            1. Inspection Branch (determines username prefix & portal route)
          </label>
          <div className="grid sm:grid-cols-2 gap-3">
            {BRANCH_LIST.map((b) => {
              const active = b.slug === branch;
              return (
                <button
                  key={b.slug}
                  type="button"
                  onClick={() => setBranch(b.slug)}
                  className={`text-left p-3.5 rounded-xl border transition flex items-start gap-3 ${
                    active
                      ? `${b.theme.softBg} border-slate-900 ring-2 ring-slate-900/10`
                      : "bg-white border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center border shrink-0 ${b.theme.badge}`}
                  >
                    <BranchIcon slug={b.slug} className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-slate-900">
                        {b.shortName}
                      </span>
                      <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                        {b.prefix}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      /branch/{b.slug}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Region + Role */}
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="region"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              2. Region / Jurisdiction
            </label>
            <select
              id="region"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            >
              {SUPPORTED_REGIONS.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="role"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              3. Branch Role
            </label>
            <select
              id="role"
              value={role}
              onChange={(e) =>
                setRole(e.target.value as "inspector" | "supervisor")
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            >
              <option value="inspector">Field Inspector (Conduct & Submit)</option>
              <option value="supervisor">
                Branch Supervisor (Review & Certify)
              </option>
            </select>
          </div>
        </div>

        {/* Name & Email */}
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="fullName"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              4. Full Name (generates initials)
            </label>
            <input
              id="fullName"
              type="text"
              required
              placeholder="e.g. John Doe"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div>
            <label
              htmlFor="email"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              Email Address
            </label>
            <input
              id="email"
              type="email"
              required
              placeholder="john.doe@agency.org"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
        </div>

        {/* Organization & License */}
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="organization"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              Agency / Organization
            </label>
            <input
              id="organization"
              type="text"
              placeholder="e.g. National Food Safety Bureau"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div>
            <label
              htmlFor="licenseNumber"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              Inspector / Accreditation ID
            </label>
            <input
              id="licenseNumber"
              type="text"
              placeholder="e.g. FSSAI-INS-9021"
              value={licenseNumber}
              onChange={(e) => setLicenseNumber(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
        </div>

        {/* Password */}
        <div>
          <label
            htmlFor="password"
            className="block text-sm font-semibold text-slate-800 mb-1.5"
          >
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            minLength={6}
            placeholder="Minimum 6 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-semibold text-sm transition shadow-sm"
        >
          <UserPlus className="w-4 h-4" />
          {submitting
            ? "Allocating Username & Creating Account..."
            : "Register & Allocate My Username"}
        </button>

        <p className="text-center text-sm text-slate-600">
          Already have an allocated username?{" "}
          <Link
            href="/login"
            className="font-semibold text-slate-900 underline underline-offset-2"
          >
            Sign in here
          </Link>
        </p>
      </form>

      {/* Live Allocation Preview Sidebar */}
      <aside className="lg:col-span-5 space-y-5 lg:sticky lg:top-24">
        <div className="rounded-2xl bg-slate-900 text-white p-6 shadow-xl space-y-5">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-300">
              <Sparkles className="w-4 h-4" />
              Live Username Allocation
            </div>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/10 text-slate-300">
              Collision-Checked
            </span>
          </div>

          <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 text-center space-y-2">
            <div className="text-xs text-slate-400">
              Allocated Username Preview
            </div>
            <div className="font-mono text-2xl sm:text-3xl font-bold tracking-wider text-white">
              {livePreview}
            </div>
            <div className="text-xs text-emerald-300 font-mono">
              Auto-directed route → /branch/{branch}
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-white/5">
              <span className="text-slate-400">Branch Prefix</span>
              <span className="font-mono font-bold text-amber-300">
                {selectedBranch.prefix} ({selectedBranch.shortName})
              </span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-white/5">
              <span className="text-slate-400">Region Code</span>
              <span className="font-mono font-bold text-sky-300">{region}</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-white/5">
              <span className="text-slate-400">Name Initials</span>
              <span className="font-mono font-bold text-emerald-300">
                {initials}
              </span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-white/5">
              <span className="text-slate-400">Role Permission</span>
              <span className="font-semibold capitalize text-violet-300">
                {role}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900">
            <ShieldCheck className="w-4 h-4 text-slate-700" />
            Selected Branch Standards
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            {selectedBranch.description}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {selectedBranch.standards.map((std) => (
              <span
                key={std}
                className={`text-[11px] font-medium px-2 py-0.5 rounded border ${selectedBranch.theme.badge}`}
              >
                {std}
              </span>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
