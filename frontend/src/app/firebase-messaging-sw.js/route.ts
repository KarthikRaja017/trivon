import { NextResponse } from "next/server";

export async function GET() {
  const swCode = `
importScripts('https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/9.23.0/firebase-messaging-compat.js');

const firebaseConfig = {
  apiKey: "${process.env.NEXT_PUBLIC_FIREBASE_API_KEY || ''}",
  authDomain: "${process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || ''}",
  projectId: "${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || ''}",
  storageBucket: "${process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || ''}",
  messagingSenderId: "${process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || ''}",
  appId: "${process.env.NEXT_PUBLIC_FIREBASE_APP_ID || ''}"
};

if (firebaseConfig.apiKey) {
  firebase.initializeApp(firebaseConfig);
  const messaging = firebase.messaging();

  // Background push alert receiver
  messaging.onBackgroundMessage((payload) => {
    console.log('[SW] Background push received:', payload);
    const title = payload.notification?.title || "Tomorrow's Co-living Menu is Out! 🍽️";
    const options = {
      body: payload.notification?.body || "Tap to Claim/Decline tomorrow's meal tokens.",
      icon: "/favicon.ico",
      badge: "/favicon.ico",
      data: payload.data || { click_action: "/dashboard/food" }
    };
    self.registration.showNotification(title, options);
  });
} else {
  console.warn("[SW] Firebase configuration variables are missing.");
}

// Redirect the resident cleanly when they tap the push banner
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const clickAction = event.notification.data?.click_action || '/dashboard/food';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      // Focus existing tab if open
      for (let i = 0; i < windowClients.length; i++) {
        const client = windowClients[i];
        if (client.url.includes('/dashboard') && 'focus' in client) {
          return client.focus().then(() => {
            if (client.navigate) return client.navigate(clickAction);
          });
        }
      }
      // Or open a fresh tab
      if (clients.openWindow) return clients.openWindow(clickAction);
    })
  );
});
  `;

  return new NextResponse(swCode, {
    headers: {
      "Content-Type": "application/javascript",
      "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
    },
  });
}
