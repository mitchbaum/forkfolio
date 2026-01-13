import admin from 'firebase-admin';
import serviceAccountKey from "../../serviceAccountKey.json"

if (!admin.apps.length) {
  admin.initializeApp({ credential: admin.credential.cert(serviceAccountKey as admin.ServiceAccount) });
  console.log("Firebase admin initialized")
}

export const adminAuth = admin.auth();
