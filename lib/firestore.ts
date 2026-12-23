import { getApps, initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

let instance: Firestore | undefined;

/**
 * Server-only Firestore client. On Firebase App Hosting the credentials and
 * project come from the runtime. Locally, `npm run dev` starts the Firestore
 * emulator and sets FIRESTORE_EMULATOR_HOST, so no credentials are needed.
 */
export function firestore() {
  if (!instance) {
    const app = getApps()[0] ?? initializeApp(
      process.env.FIRESTORE_EMULATOR_HOST && !process.env.GOOGLE_CLOUD_PROJECT && !process.env.GCLOUD_PROJECT
        ? { projectId: "demo-firelight" }
        : undefined,
    );
    instance = getFirestore(app);
    instance.settings({ ignoreUndefinedProperties: true });
  }
  return instance;
}
