"use client";

import { useState } from "react";

interface Props {
  members: { username: string; full_name: string; role: string }[];
  self: string;
  refresh: () => Promise<void>;
}

export function RoleManager({ members, self, refresh }: Props) {
  const [saving, setSaving] = useState("");
  const [message, setMessage] = useState("");

  async function change(username: string, role: string) {
    if (!window.confirm(`Change ${username}'s role to ${role}? This takes effect immediately.`)) return;
    setSaving(username);
    setMessage("");
    try {
      const response = await fetch("/api/admin/roles", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, role }),
      });
      const data = await response.json();
      if (!response.ok) {
        setMessage(data.error || "Unable to update this role.");
        return;
      }
      await refresh();
      setMessage(`${username} is now a ${role}. Ask them to refresh their dashboard.`);
    } catch {
      setMessage("Could not confirm the change. Refresh the page to check the saved role.");
    } finally {
      setSaving("");
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-bold text-slate-900">Manage branch roles</h2>
      <p className="mt-1 text-sm text-slate-600">
        Inspectors create and submit reports. Supervisors can also review reports submitted by others.
        Changing a role leaves admin access unchanged.
      </p>
      <p role="status" className="my-3 text-sm font-medium text-sky-900">{message}</p>
      <ul className="divide-y divide-slate-200">
        {members.map(({ username, full_name, role }) => {
          const next = role === "inspector" ? "supervisor" : "inspector";
          return (
            <li key={username} className="flex flex-wrap items-center gap-4 py-4">
              <div className="mr-auto">
                <div className="font-semibold text-slate-900">{full_name}</div>
                <div className="font-mono text-xs text-slate-600">{username}</div>
              </div>
              <span className="rounded-lg bg-slate-100 px-3 py-1 text-sm font-medium capitalize text-slate-800">{role}</span>
              {username === self ? (
                <span className="text-sm text-slate-500">Your account</span>
              ) : (
                <button type="button" disabled={!!saving}
                  aria-label={`Change ${username} to ${next}`}
                  onClick={() => change(username, next)}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50">
                  {saving === username ? "Saving..." : <>Make <span className="capitalize">{next}</span></>}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
