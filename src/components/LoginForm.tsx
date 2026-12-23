"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Compass, LogIn } from "lucide-react";
import { getBranchFromUsername } from "@/lib/branches";
import { BranchIcon } from "./BranchIcon";

export function LoginForm() {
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

  return (
    <div className="max-w-xl mx-auto">
      {/* Login Card */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5"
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

    </div>
  );
}
