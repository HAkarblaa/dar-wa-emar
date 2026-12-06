/* Persistent notifications in Supabase; per-device read state/preferences. */
const notificationState = {
  rows: [],
  ready: false,
  error: "",
  loading: false,
  more: false,
  identity: "guest",
  epoch: 0,
  read: [],
  preferences: { enabled: true, city: "", type: "" },
};
function notificationStorageKey() {
  return "dar-notifications-v8-" + notificationState.identity;
}
function loadNotificationPreferences() {
  try {
    const s = JSON.parse(
      localStorage.getItem(notificationStorageKey()) || "{}",
    );
    notificationState.read = Array.isArray(s.read)
      ? s.read.filter((x) => typeof x === "string").slice(-1500)
      : [];
    notificationState.preferences = {
      enabled: s.preferences?.enabled !== false,
      city: String(s.preferences?.city || ""),
      type: ["sale", "rent"].includes(s.preferences?.type)
        ? s.preferences.type
        : "",
    };
  } catch {
    notificationState.read = [];
    notificationState.preferences = { enabled: true, city: "", type: "" };
  }
}
function saveNotificationPreferences() {
  try {
    localStorage.setItem(
      notificationStorageKey(),
      JSON.stringify({
        read: notificationState.read.slice(-1500),
        preferences: notificationState.preferences,
      }),
    );
  } catch {
    toast("تعذر حفظ إعدادات الإشعارات بهذا المتصفح.");
  }
}
function resetNotificationIdentity(id) {
  const identity = id || "guest";
  if (notificationState.identity === identity) return;
  notificationState.epoch++;
  notificationState.identity = identity;
  notificationState.rows = [];
  notificationState.loading = false;
  notificationState.ready = false;
  notificationState.error = "";
  notificationState.more = false;
  loadNotificationPreferences();
  updateNotificationBadge();
  // Clear any private rows left in a notification screen before the next fetch.
  updateNotificationFeed();
}
function notificationVisible(n) {
  if (n.kind === "moderation") return true;
  const p = notificationState.preferences;
  return (
    p.enabled &&
    (!p.city || !n.city || n.city === p.city) &&
    (!p.type || !n.property_type || n.property_type === p.type)
  );
}
function visibleNotifications() {
  return notificationState.rows.filter(notificationVisible);
}
function updateNotificationBadge() {
  const button = document.getElementById("notifications");
  if (!button) return;
  const count = visibleNotifications().filter(
    (n) => !notificationState.read.includes(String(n.id)),
  ).length;
  let badge = button.querySelector(".notification-count");
  if (!badge) {
    badge = document.createElement("span");
    badge.className = "notification-count";
    button.append(badge);
  }
  badge.textContent = count > 99 ? "99+" : String(count);
  badge.hidden = !count;
  button.setAttribute(
    "aria-label",
    count ? `الإشعارات، ${count} غير مقروءة في القائمة المحمّلة` : "الإشعارات",
  );
}
function safeNotificationLink(link) {
  return /^#(?:home|sale|rent|map|projects|account|manage|property\/[A-Za-z0-9_.%~-]+)$/.test(
    link || "",
  )
    ? link
    : "#home";
}
function notificationRow(n) {
  const read = notificationState.read.includes(String(n.id));
  const date = new Date(n.created_at);
  const formatted = Number.isNaN(date.getTime())
    ? ""
    : new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Baghdad",
      }).format(date);
  return `<article class="notification-row ${read ? "is-read" : "is-unread"}"><div class="notification-symbol">${icon(n.kind === "listing" ? "home" : n.kind === "moderation" ? "check" : "bell")}</div><div><a href="${esc(safeNotificationLink(n.link))}" data-notification-open="${esc(n.id)}"><h3>${esc(n.title)}</h3><p>${esc(n.body)}</p></a><small>${esc(formatted)}${n.recipient_id ? " • إشعار خاص" : ""}</small>${read ? "" : `<button class="text-link" data-notification-read="${esc(n.id)}">تحديد كمقروء</button>`}</div></article>`;
}
function notificationFeed() {
  const notes = visibleNotifications();
  return `${notificationState.error ? `<p class="note" role="status">${esc(notificationState.error)}</p>` : ""}${notificationState.loading && !notificationState.rows.length ? '<p role="status">جارٍ تحميل الإشعارات…</p>' : ""}${notes.map(notificationRow).join("") || (!notificationState.loading && !notificationState.error ? empty("ماكو إشعارات تطابق تفضيلاتك بعد.") : "")}${notificationState.more ? '<button id="notification-more" class="secondary">تحميل إشعارات أقدم</button>' : ""}`;
}
function updateNotificationFeed() {
  const feed = document.getElementById("notification-feed");
  if (feed) feed.innerHTML = notificationFeed();
  updateNotificationBadge();
}
async function refreshNotifications(older = false) {
  if (notificationState.loading || !listingCloud) return;
  const epoch = notificationState.epoch;
  notificationState.loading = true;
  notificationState.error = "";
  updateNotificationFeed();
  try {
    let query = listingCloud
      .from("dar_notifications")
      .select(
        "id,kind,title,body,link,city,property_type,recipient_id,created_at",
      )
      .order("id", { ascending: false })
      .limit(50);
    if (older && notificationState.rows.length)
      query = query.lt(
        "id",
        notificationState.rows[notificationState.rows.length - 1].id,
      );
    const rows = await cloudResult(query);
    if (epoch !== notificationState.epoch) return;
    const entries = new Map(
      [...notificationState.rows, ...rows].map((n) => [String(n.id), n]),
    );
    notificationState.rows = [...entries.values()]
      .sort((a, b) => Number(b.id) - Number(a.id))
      .slice(0, 500);
    if (older || notificationState.rows.length <= 50)
      notificationState.more =
        rows.length === 50 && notificationState.rows.length < 500;
    notificationState.ready = true;
  } catch (error) {
    if (epoch !== notificationState.epoch) return;
    notificationState.ready = false;
    notificationState.error = ["42P01", "PGRST205"].includes(error.code)
      ? "الإشعارات تحتاج تشغيل notifications-setup.sql بمشروع العقارات أولاً."
      : "تعذر تحميل الإشعارات. تحقق من الاتصال وإعدادات قاعدة البيانات ثم اضغط تحديث.";
  } finally {
    if (epoch === notificationState.epoch) {
      notificationState.loading = false;
      updateNotificationFeed();
    }
  }
}
function notificationAdminForm() {
  if (!listingAdmin) return "";
  return `<details class="panel notification-composer"><summary>${icon("bell")} إرسال إشعار من الأدمن</summary><form id="notification-compose" class="form-grid"><label class="full">عنوان الإشعار<input name="title" required maxlength="120"></label><label class="full">نص الإشعار<textarea name="body" required maxlength="1200" rows="3"></textarea></label><label>لمن تريد ترسل؟<select name="audience" id="notification-audience"><option value="all">كل المستخدمين والزوار</option><option value="city">محافظة محددة</option><option value="user">مستخدم محدد</option></select></label><label id="notification-city-field" hidden>المحافظة<select name="city">${Object.keys(
    authGovernorates,
  )
    .map((c) => `<option>${esc(c)}</option>`)
    .join(
      "",
    )}</select></label><label id="notification-user-field" hidden>معرّف المستخدم من Supabase (UUID)<input name="recipient" dir="ltr" placeholder="UUID"></label><label>تصنيف الإشعار<select name="propertyType"><option value="">عام</option><option value="sale">بيع</option><option value="rent">إيجار</option></select></label><label class="full">الصفحة عند الضغط<select name="link"><option value="#home">الرئيسية</option><option value="#sale">عقارات للبيع</option><option value="#rent">عقارات للإيجار</option><option value="#map">الخريطة</option><option value="#projects">أعمالنا</option></select></label><label class="full">أو معرّف عقار منشور (اختياري)<input name="propertyId" maxlength="100" dir="ltr"></label><p class="note full">إرسال المحافظة يظهر للمهتمين بها حسب تفضيلاتهم؛ الإشعار عام. إرسال مستخدم محدد يكون خاصاً.</p><p class="full" id="notification-send-status" role="status"></p><button type="submit">نشر الإشعار</button></form></details>`;
}
function notificationsPage() {
  const p = notificationState.preferences;
  return `${head("الإشعارات")}<div class="notification-toolbar"><button id="notification-refresh" class="secondary">تحديث</button><button id="notification-read-all" class="secondary">تحديد القائمة كمقروءة</button></div><details class="panel notification-preferences"><summary>تفضيلات الإشعارات</summary><form id="notification-preferences" class="form-grid"><label class="full notification-checkbox"><input name="enabled" type="checkbox" ${p.enabled ? "checked" : ""}> عرض إشعارات العقارات والأدمن</label><label>المحافظة<select name="city"><option value="">كل المحافظات</option>${Object.keys(
    authGovernorates,
  )
    .map((c) => `<option ${c === p.city ? "selected" : ""}>${esc(c)}</option>`)
    .join(
      "",
    )}</select></label><label>اهتمامي<select name="type"><option value="">بيع وإيجار</option><option value="sale" ${p.type === "sale" ? "selected" : ""}>بيع</option><option value="rent" ${p.type === "rent" ? "selected" : ""}>إيجار</option></select></label><p class="note full">حالات الموافقة والرفض الخاصة بحسابك تبقى ظاهرة. القراءة والتفضيلات محفوظة بهذا المتصفح لكل حساب.</p><button type="submit">حفظ التفضيلات</button></form></details>${notificationAdminForm()}<p class="demo-footnote">هذه إشعارات داخل الموقع. تحديث تلقائي كل دقيقة أثناء فتحه. وصولها والجهاز مغلق يحتاج ربط خدمة Push لاحقاً. العدد على الجرس يخص الإشعارات المحمّلة.</p><section id="notification-feed" aria-live="polite">${notificationFeed()}</section>`;
}
function markNotificationsRead(ids) {
  notificationState.read = [
    ...new Set([...notificationState.read, ...ids.map(String)]),
  ].slice(-1500);
  saveNotificationPreferences();
  updateNotificationFeed();
}
function startNotifications() {
  loadNotificationPreferences();
  resetNotificationIdentity(listingUser?.id);
  void refreshNotifications();
  setInterval(() => {
    if (!document.hidden && notificationState.ready)
      void refreshNotifications();
  }, 60000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && notificationState.ready)
      void refreshNotifications();
  });
}
document.addEventListener("click", (event) => {
  const b = event.target.closest("button,a");
  if (!b) return;
  if (b.id === "notification-refresh") void refreshNotifications();
  if (b.id === "notification-more") void refreshNotifications(true);
  if (b.id === "notification-read-all")
    markNotificationsRead(visibleNotifications().map((n) => n.id));
  if (b.dataset.notificationRead)
    markNotificationsRead([b.dataset.notificationRead]);
  if (b.dataset.notificationOpen)
    markNotificationsRead([b.dataset.notificationOpen]);
});
document.addEventListener("change", (event) => {
  if (event.target.id === "notification-audience") {
    document.getElementById("notification-city-field").hidden =
      event.target.value !== "city";
    document.getElementById("notification-user-field").hidden =
      event.target.value !== "user";
  }
});
document.addEventListener("submit", async (event) => {
  const form = event.target;
  if (!["notification-compose", "notification-preferences"].includes(form.id))
    return;
  event.preventDefault();
  const data = new FormData(form);
  if (form.id === "notification-preferences") {
    notificationState.preferences = {
      enabled: data.has("enabled"),
      city: String(data.get("city")),
      type: String(data.get("type")),
    };
    saveNotificationPreferences();
    updateNotificationFeed();
    toast("تم حفظ تفضيلات الإشعارات.");
    return;
  }
  const status = document.getElementById("notification-send-status");
  if (!listingUser || !listingAdmin) {
    status.textContent = "هذا الإجراء للأدمن فقط.";
    return;
  }
  const recipient = String(data.get("recipient") || "").trim();
  if (
    data.get("audience") === "user" &&
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      recipient,
    )
  ) {
    status.textContent = "اكتب UUID صحيح للمستخدم من Supabase.";
    return;
  }
  const propertyId = String(data.get("propertyId") || "").trim();
  if (propertyId && !publicListings.some((p) => p.id === propertyId)) {
    status.textContent = "معرّف العقار غير موجود بالإعلانات المنشورة المحمّلة.";
    return;
  }
  const payload = {
    kind: "admin",
    title: String(data.get("title")).trim(),
    body: String(data.get("body")).trim(),
    link: propertyId ? "#property/" + propertyId : String(data.get("link")),
    city: data.get("audience") === "city" ? String(data.get("city")) : null,
    property_type: data.get("propertyType") || null,
    recipient_id: data.get("audience") === "user" ? recipient : null,
    created_by: listingUser.id,
  };
  if (!payload.title || !payload.body) {
    status.textContent = "اكتب عنوان ونص الإشعار.";
    return;
  }
  const button = form.querySelector("[type=submit]");
  button.disabled = true;
  status.textContent = "جارٍ نشر الإشعار…";
  try {
    await cloudResult(listingCloud.from("dar_notifications").insert(payload));
    form.reset();
    document.getElementById("notification-city-field").hidden = true;
    document.getElementById("notification-user-field").hidden = true;
    status.textContent = "تم نشر الإشعار بنجاح.";
    await refreshNotifications();
  } catch {
    status.textContent =
      "تعذر نشر الإشعار. تأكد من تشغيل ملف SQL وأن حسابك أدمن فعلي بقاعدة البيانات.";
  } finally {
    button.disabled = false;
  }
});

document.addEventListener("input", (event) => {
  const form = event.target.closest(
    "#notification-compose,#notification-preferences",
  );
  if (form) form.dataset.dirty = "true";
});
