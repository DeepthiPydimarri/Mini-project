import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

export function getDb() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId) throw new Error("Missing FIREBASE_PROJECT_ID");
  const existing = getApps().find(app => app.name === "inspectflow");
  if (existing) return getFirestore(existing);

  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;
  if (!!clientEmail !== !!privateKey) {
    throw new Error("Provide both Firebase service account settings or use application default credentials.");
  }
  const credential = clientEmail && privateKey
    ? cert({ projectId, clientEmail, privateKey: privateKey.replace(/\\n/g, "\n") })
    : applicationDefault();
  return getFirestore(initializeApp({ projectId, credential }, "inspectflow"));
}
