/**
 * Firebase Cloud Messaging (web push) — structured but NOT live until
 * NEXT_PUBLIC_FIREBASE_* env vars are configured by the owner.
 * All functions fail soft (return null / no-op) when unconfigured.
 */
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(config.apiKey && config.projectId && config.appId);

export async function requestNotificationPermission(): Promise<string | null> {
  if (!isFirebaseConfigured || typeof window === "undefined") return null;
  try {
    const { initializeApp, getApps } = await import("firebase/app");
    const { getMessaging, getToken } = await import("firebase/messaging");
    const app = getApps()[0] ?? initializeApp(config);
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return null;
    return await getToken(getMessaging(app), {
      vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
    });
  } catch {
    return null;
  }
}

export function onMessageListener(): Promise<unknown> {
  // Callers loop `while (active) await onMessageListener()`.
  // When Firebase is not configured this promise never resolves,
  // so the loop parks silently instead of busy-spinning.
  if (!isFirebaseConfigured || typeof window === "undefined") {
    return new Promise(() => {});
  }
  return (async () => {
    const { initializeApp, getApps } = await import("firebase/app");
    const { getMessaging, onMessage } = await import("firebase/messaging");
    const app = getApps()[0] ?? initializeApp(config);
    return new Promise((resolve) => {
      const unsub = onMessage(getMessaging(app), (payload) => { unsub(); resolve(payload); });
    });
  })();
}
