// Run after next build with a local Firestore emulator on 127.0.0.1:8080.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import next from "next";

const projectId = "demo-inspectflow";
Object.assign(process.env, {
  NODE_ENV: "production",
  FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
  FIREBASE_PROJECT_ID: projectId,
  GOOGLE_APPLICATION_CREDENTIALS: "",
  FIREBASE_CLIENT_EMAIL: "",
  FIREBASE_PRIVATE_KEY: "",
  INSPECTFLOW_SECRET: randomBytes(32).toString("hex"),
});
const db = getFirestore(initializeApp({ projectId }));
const app = next({ dev: false });
await app.prepare();
const server = createServer(app.getRequestHandler()).listen(0, "127.0.0.1");
await once(server, "listening");
const url = "http://127.0.0.1:" + server.address().port;

async function request(path, status, cookie = "", body, method = body ? "POST" : "GET") {
  const res = await fetch(url + path, {
    method, headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify(body), redirect: "manual",
  });
  const text = await res.text();
  if (status) assert.equal(res.status, status, path + " " + text.slice(0, 150));
  return {
    status: res.status, cookie: res.headers.get("set-cookie")?.split(";")[0],
    data: res.headers.get("content-type")?.includes("json") ? JSON.parse(text) : text,
  };
}

try {
  const run = randomBytes(6).toString("hex");
  const password = randomBytes(12).toString("hex");
  const person = { fullName: "Test Inspector", branch: "food", region: "IN", password };
  const register = (name, options = {}, status = 201) =>
    request("/api/auth/register", status, "", { ...person, email: name + run + "@example.org", ...options });
  await register("admin", { role: "supervisor" }, 400);
  const preview = await request("/api/username-preview?branch=food&region=IN&fullName=Test%20Inspector", 200);
  const [a, b] = await Promise.all([register("first"), register("second")]);
  const names = [a.data.allocatedUsername, b.data.allocatedUsername];
  assert.notEqual(names[0], names[1]);
  assert(names.includes(preview.data.previewUsername));
  await register("first", {}, 409);
  const other = await register("other", { branch: "medical" });
  const login = { username: names[0].toLowerCase(), password };
  await request("/api/auth/login", 401, "", { ...login, password: "incorrect" });
  const { cookie } = await request("/api/auth/login", 200, "", login);
  assert(cookie);
  await request("/api/inspections", 401);
  await request("/api/inspections?branch=medical", 403, cookie);
  const checklist = Array.from({ length: 5 }, (_, i) => ({
    id: "food-" + (i + 1), result: "pass", measurementValue: "10", notes: "",
  }));
  const { data: { inspection } } = await request("/api/inspections", 201, cookie, {
    facilityName: "Test facility", facilityLocation: "Test location", batchNumber: run, checklist,
  });
  const path = "/api/inspections/" + inspection.id;
  const patch = (actor, body, status = 200) => request(path, status, actor, body, "PATCH");
  const approve = { action: "review", decision: "approve" };
  await request(path, 403, other.cookie);
  await patch(b.cookie, { submitNow: true }, 403);
  await patch(cookie, { submitNow: true });
  await patch(b.cookie, approve, 403);
  assert.equal(a.data.user.role, "inspector");
  assert.equal(a.data.user.isBranchAdmin, false);
  const setRole = (session, username, role, status) =>
    request("/api/admin/roles", status, session, { username, role }, "PATCH");
  await setRole("", names[1], "supervisor", 401);
  await setRole(cookie, names[1], "supervisor", 403);
  const admin = await register("manager", { fullName: "Branch Manager" });
  const manager = admin.data.allocatedUsername;
  await db.doc("users/" + manager).update({ is_branch_admin: true, role: "supervisor" });
  await setRole(admin.cookie, manager, "inspector", 403);
  await setRole(admin.cookie, other.data.allocatedUsername, "supervisor", 403);
  await setRole(admin.cookie, names[1], "admin", 400);
  await setRole(admin.cookie, names[1], "supervisor", 200);
  assert.equal((await request("/api/auth/me", 200, b.cookie)).data.user.role, "supervisor");
  await setRole(b.cookie, names[0], "supervisor", 403);
  await setRole(admin.cookie, names[1], "inspector", 200);
  await patch(b.cookie, approve, 403);
  await setRole(admin.cookie, names[1], "supervisor", 200);
  const adminPage = await request("/branch/food", 200, admin.cookie);
  assert(adminPage.data.includes("Manage Roles") && adminPage.data.includes("Branch Admin"));
  const memberPage = await request("/branch/food", 200, cookie);
  assert(memberPage.data.includes("Your role") && !memberPage.data.includes("Manage Roles"));
  await patch(b.cookie, { action: "review", decision: "request_revision", reviewComments: "Check" });
  await patch(cookie, { submitNow: true });
  const reviews = await Promise.all([patch(b.cookie, approve, 0), patch(b.cookie, approve, 0)]);
  assert.deepEqual(reviews.map(r => r.status).sort(), [200, 409]);
  const { data } = await request(path, 200, cookie);
  assert.match(data.inspection.certificate_number, /^CERT-FOOD-/);
  assert.equal(data.auditLogs.filter(log => log.action === "INSPECTION_APPROVED").length, 1);
  await request(path + "/export", 200, cookie, { format: "PDF" });
  const dashboard = await request("/api/inspections", 200, cookie);
  assert(dashboard.data.auditLogs.some(log => log.action === "ROLE_CHANGED" && log.actor_username === manager));
  assert(!JSON.stringify(dashboard.data).includes("password_hash"));
  assert(dashboard.data.inspections.every(row => row.branch === "food"));
  await request("/branch/food", 200, cookie);
  await request("/branch/food/certificate/" + inspection.id, 200, cookie);
  console.log("Firestore workflow passed, including concurrent registration and approval.");
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  server.close();
  await db.terminate();
  await app.close();
}
