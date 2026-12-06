/* Public settings only. Secrets belong in Supabase Edge Function Secrets. */
globalThis.DAR_PLATFORM_CONFIG = Object.freeze({
  deferContactVerification: true, // Temporary v10: admin approval; no contact messages.
  phoneChannel: "whatsapp", // Requires Supabase Phone + Twilio WhatsApp setup.
  firebase: null, // Paste firebaseConfig object from your NEW Dar-Wa-Emar Web App.
  vapidKey: "", // Firebase Cloud Messaging > Web Push certificates PUBLIC key.
  firebaseSdkVersion: "12.7.0",
});
