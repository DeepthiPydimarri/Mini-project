"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Compass, LogIn, ShieldCheck } from "lucide-react";
import { getBranchFromUsername, type BranchSlug } from "@/lib/branches";
import { BranchIcon } from "./BranchIcon";

const DEMO_ACCOUNTS: Array<{
  username: string;
  role: string;
  branch: BranchSlug;
  label: string;
}> = [
  {
    username: "FOOD-IN-JD01",
    role: "Inspector",
    branch: "food",
    label: "Food & Beverage",
  },
  {
    username: "FOOD-IN-SM01",
    role: "Supervisor",
    branch: "food",
    label: "Food & Beverage",
  },
  {
    username: "MED-US-AS01",
    role: "Inspector",
    branch: "medical",
    label: "Medical & Pharma",
  },
  {
    username: "MED-US-DR01",
    role: "Supervisor",
    branch: "medical",
    label: "Medical & Pharma",
  },
  {
    username: "AGRI-IN-RK01",
    role: "Inspector",
    branch: "agricultural",
    label: "Agricultural",
  },
  {
    username: "AGRI-IN-PV01",
    role: "Supervisor",
    branch: "agricultural",
    label: "Agricultural",
  },
  {
    username: "GEN-EU-KL01",
    role: "Inspector",
    branch: "general",
    label: "General Goods",
  },
  {
    username: "GEN-EU-MR01",
    role: "Supervisor",
    branch: "general",
    label: "General Goods",
  },
];

export function LoginForm({ showDemo }: { showDemo: boolean }) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const detectedBranch = getBranchFromUsername(username);

  async function submitCredentials(targetUsername: string, targetPassword: string) {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: targetUsername,
          password: targetPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        setLoading(false);
        return;
      }
      router.push(data.redirectTo);
      router.refresh();
    } catch {
      setError("Network error while signing in.");
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void submitCredentials(username, password);
  }

  function handleDemoLogin(demoUsername: string) {
    setUsername(demoUsername);
    setPassword("Password123!");
    void submitCredentials(demoUsername, "Password123!");
  }

  return (
    <div className="grid lg:grid-cols-12 gap-8 items-start">
      {/* Login Card */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5"
      >
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Sign In to Your Branch
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Enter your allocated username. InspectFlow reads your username
            prefix and directs you to the corresponding branch workspace.
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="username"
            className="block text-sm font-semibold text-slate-800 mb-1.5"
          >
            Allocated Username
          </label>
          <input
            id="username"
            type="text"
            required
            placeholder="e.g. FOOD-IN-JD01 or MED-US-AS01"
            value={username}
            onChange={(e) => setUsername(e.target.value.toUpperCase())}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono uppercase text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        {/* Live Branch Router Feedback */}
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between ${
            detectedBranch
              ? `${detectedBranch.theme.softBg} ${detectedBranch.theme.border}`
              : "bg-slate-50 border-slate-200 text-slate-500"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {detectedBranch ? (
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center border ${detectedBranch.theme.badge}`}
              >
                <BranchIcon slug={detectedBranch.slug} className="w-3.5 h-3.5" />
              </div>
            ) : (
              <Compass className="w-4 h-4 text-slate-400" />
            )}
            <div>
              <div className="font-semibold text-slate-800">
                {detectedBranch
                  ? `Detected Branch: ${detectedBranch.name}`
                  : "Branch Router Standby"}
              </div>
              <div className="text-slate-600 font-mono">
                {detectedBranch
                  ? `Will direct to /branch/${detectedBranch.slug}`
                  : "Enter prefix GEN-, FOOD-, AGRI-, or MED-"}
              </div>
            </div>
          </div>
          {detectedBranch && (
            <ArrowRight className={`w-4 h-4 ${detectedBranch.theme.text}`} />
          )}
        </div>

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
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-semibold text-sm transition"
        >
          <LogIn className="w-4 h-4" />
          {loading ? "Authenticating & Routing..." : "Sign In & Route to Branch"}
        </button>

        <p className="text-center text-sm text-slate-600">
          Need an allocated username?{" "}
          <Link
            href="/register"
            className="font-semibold text-slate-900 underline underline-offset-2"
          >
            Register here
          </Link>
        </p>
      </form>

      {showDemo && (
      <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-slate-700" />
              Quick Demo Accounts (Seeded in SQLite)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click any account below to test instant username-based branch
              routing (Password: <code className="font-mono">Password123!</code>).
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-2.5">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.username}
              type="button"
              disabled={loading}
              onClick={() => handleDemoLogin(acc.username)}
              className="text-left p-3 rounded-xl border border-slate-200 hover:border-slate-400 hover:bg-slate-50 transition flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <BranchIcon
                  slug={acc.branch}
                  className="w-4 h-4 text-slate-700 shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-mono text-xs font-bold text-slate-900 truncate">
                    {acc.username}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {acc.label} · {acc.role}
                  </div>
                </div>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>
          ))}
        </div>
      </div>
      )}
    </div>
  );
}
