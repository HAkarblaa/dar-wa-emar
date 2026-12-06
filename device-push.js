async function clearDevicePushContext() {
  await caches.delete("dar-push-context-v9");
  const registration = await navigator.serviceWorker?.getRegistration();
  if (registration) {
    const notices = await registration.getNotifications();
    notices.forEach((n) => n.close());
  }
}
async function restoreDevicePushContext() {
  const saved = JSON.parse(localStorage.getItem("dar-push-current") || "null");
  if (!platformReady() || saved?.user !== listingUser.id) return;
  const registration = await navigator.serviceWorker.ready;
  const cache = await caches.open("dar-push-context-v9");
  await cache.put(
    new URL("dar-push-context", registration.scope).href,
    new Response(JSON.stringify({ userId: listingUser.id }), {
      headers: { "Content-Type": "application/json" },
    }),
  );
}
let darMessaging = null;
async function firebaseMessaging() {
  const config = DAR_PLATFORM_CONFIG;
  if (!config.firebase || !config.vapidKey)
    throw new Error(
      listingAdmin
        ? "ربط Firebase بعده ما مفعّل. أضف إعدادات المشروع ومفتاح VAPID العام حسب التعليمات."
        : "إشعارات الجهاز غير مفعّلة حالياً. تقدر تتابعها من جرس الموقع.",
    );
  if (darMessaging) return darMessaging;
  const [{ initializeApp, getApps }, { getMessaging, isSupported, onMessage }] =
    await Promise.all([
      import("https://www.gstatic.com/firebasejs/12.7.0/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/12.7.0/firebase-messaging.js"),
    ]);
  if (!(await isSupported()))
    throw new Error(
      "هذا المتصفح لا يدعم إشعارات الجهاز بهذه الطريقة. على iPhone جرّب تثبيت الموقع بالشاشة الرئيسية ثم افتحه منها.",
    );
  const app = getApps()[0] || initializeApp(config.firebase);
  darMessaging = getMessaging(app);
  onMessage(darMessaging, (payload) => {
    if (
      listingUser &&
      (!payload.data?.recipient || payload.data.recipient === listingUser.id)
    ) {
      toast(payload.data?.title || "إشعار جديد من دار وعمار");
      void refreshNotifications();
    }
  });
  return darMessaging;
}
async function enableDevicePush() {
  if (!platformReady()) throw new Error("سجّل بحساب مؤكد ومفعّل أولاً.");
  if (!("Notification" in window))
    throw new Error("المتصفح لا يدعم الإشعارات.");
  const messaging = await firebaseMessaging();
  if ((await Notification.requestPermission()) !== "granted")
    throw new Error(
      "لم تمنح صلاحية الإشعارات. تقدر تغيّرها من إعدادات الموقع بالمتصفح.",
    );
  const { getToken } =
    await import("https://www.gstatic.com/firebasejs/12.7.0/firebase-messaging.js");
  const registration = await navigator.serviceWorker.ready;
  const token = await getToken(messaging, {
    vapidKey: DAR_PLATFORM_CONFIG.vapidKey,
    serviceWorkerRegistration: registration,
  });
  if (!token) throw new Error("تعذر تسجيل الجهاز.");
  await platformCall("push_register", {
    token,
    preferences: notificationState.preferences,
  });
  localStorage.setItem(
    "dar-push-current",
    JSON.stringify({ token, user: listingUser.id }),
  );
  await restoreDevicePushContext();
}
async function removeDevicePush() {
  await clearDevicePushContext();
  const stored = JSON.parse(localStorage.getItem("dar-push-current") || "null");
  if (stored && listingUser?.id === stored.user)
    await platformCall("push_remove", { token: stored.token });
  if (darMessaging) {
    const { deleteToken } =
      await import("https://www.gstatic.com/firebasejs/12.7.0/firebase-messaging.js");
    await deleteToken(darMessaging);
  }
  localStorage.removeItem("dar-push-current");
}
document.addEventListener("click", async (event) => {
  const b = event.target.closest("button");
  if (!b || !["enable-device-push", "disable-device-push"].includes(b.id))
    return;
  b.disabled = true;
  const status = document.getElementById("device-push-status");
  try {
    if (b.id === "enable-device-push") {
      await enableDevicePush();
      status.textContent = "تم تسجيل الجهاز للإشعارات.";
    } else {
      await removeDevicePush();
      status.textContent = "تم إلغاء اشتراك هذا الحساب على الجهاز.";
    }
  } catch (error) {
    status.textContent = error.message || "تعذر إعداد الإشعارات.";
  } finally {
    b.disabled = false;
  }
});
document.addEventListener("submit", async (event) => {
  if (event.target.id !== "notification-preferences" || !listingUser) return;
  try {
    const saved = JSON.parse(
      localStorage.getItem("dar-push-current") || "null",
    );
    if (saved?.user === listingUser.id)
      await platformCall("push_register", {
        token: saved.token,
        preferences: notificationState.preferences,
      });
  } catch {
    toast("تفضيلات الموقع محفوظة؛ تعذر تحديث تفضيلات إشعارات الجهاز.");
  }
});
