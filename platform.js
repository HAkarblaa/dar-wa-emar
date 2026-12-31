/* Account-scoped cloud state is kept out of the legacy shared IndexedDB store. */
const platformState = {
  identity: null,
  profile: null,
  favorites: [],
  requests: [],
  searches: [],
  available: false,
  error: "",
  epoch: 0,
  load: 0,
};
const signedMediaCache = new Map();
function platformReady() {
  return Boolean(listingUser && platformState.profile?.ready);
}
function accountStatusLabel(status) {
  return (
    {
      pending: "بانتظار موافقة الأدمن",
      approved: "حساب مفعّل",
      rejected: "مرفوض",
      suspended: "موقوف",
    }[status] || "لم يكتمل التفعيل"
  );
}
async function platformCall(action, payload = {}) {
  return cloudResult(listingCloud.rpc("dar_platform", { action, payload }));
}
function resetPlatformIdentity(id) {
  if (platformState.identity === (id || null)) return;
  platformState.identity = id || null;
  platformState.epoch++;
  platformState.load++;
  if ("caches" in window) void clearDevicePushContext().catch(() => {});
  platformState.profile = null;
  platformState.favorites = [];
  platformState.requests = [];
  platformState.searches = [];
  platformState.available = false;
  platformState.error = "";
  signedMediaCache.clear();
}
function currentFavorites() {
  return listingUser ? platformState.favorites : state.favorites;
}
function currentRequests() {
  return listingUser
    ? platformState.requests
    : state.requests.filter((r) => r.demo);
}
async function signedMedia(paths = []) {
  return Promise.all(
    paths.map(async (path) => {
      if (
        typeof path !== "string" ||
        !/^[0-9a-f-]{36}\/[a-zA-Z0-9_-]+\.jpg$/.test(path)
      )
        throw new Error("مسار صورة غير صالح");
      const old = signedMediaCache.get(path);
      if (old && old.expiry > Date.now()) return old.url;
      const data = await cloudResult(
        listingCloud.storage.from("dar-media").createSignedUrl(path, 3600),
      );
      signedMediaCache.set(path, {
        url: data.signedUrl,
        expiry: Date.now() + 45 * 60000,
      });
      return data.signedUrl;
    }),
  );
}
async function hydrateCloudImages(item) {
  if (Array.isArray(item.mediaPaths) && item.mediaPaths.length) {
    try {
      item.photos = await signedMedia(item.mediaPaths);
    } catch {
      item.photos = ["icon.svg"];
      item.photoError = true;
    }
  }
  if (!Array.isArray(item.photos) || !item.photos.length)
    item.photos = ["icon.svg"];
  return item;
}
async function uploadMedia(dataUrls) {
  if (!platformReady())
    throw new Error("تأكيد الحساب وموافقة الأدمن مطلوبة لرفع الصور.");
  const paths = [];
  for (const source of dataUrls) {
    if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(source))
      throw new Error("الصورة المضغوطة غير صالحة.");
    const blob = await (await fetch(source)).blob();
    const path = listingUser.id + "/" + crypto.randomUUID() + ".jpg";
    await cloudResult(
      listingCloud.storage
        .from("dar-media")
        .upload(path, blob, { contentType: "image/jpeg", upsert: false }),
    );
    paths.push(path);
  }
  return paths;
}
async function loadPlatform() {
  resetPlatformIdentity(listingUser?.id);
  if (!listingUser) return;
  const epoch = platformState.epoch, request = ++platformState.load;
  const current = () => epoch === platformState.epoch && request === platformState.load;
  try {
    // Role and readiness come from the authenticated server RPC, never local flags.
    const profile = await listingRead(platformCall("account"));
    if (!current()) return;
    if (!profile || profile.id !== listingUser?.id || typeof profile.admin !== "boolean")
      throw new Error("بيانات حالة الحساب غير مكتملة. تحقق من تثبيت platform-setup.sql.");
    platformState.profile = profile;
    platformState.available = true;
    platformState.error = "";
    listingAdmin = profile.admin === true;
    refreshPlatformView();

    const results = await Promise.allSettled(["favorites", "requests", "searches"].map(action =>
      listingRead(platformCall(action))));
    if (!current()) return;
    const failures = [];
    for (let i = 0; i < results.length; i++) {
      const key = ["favorites", "requests", "searches"][i];
      const result = results[i];
      if (result.status === "rejected") {
        failures.push(key + ": " + listingErrorDetail(result.reason));
        continue;
      }
      if (!Array.isArray(result.value)) { failures.push(key + ": استجابة غير مكتملة"); continue; }
      if (key !== "requests") { platformState[key] = result.value; continue; }
      const models = await Promise.all(result.value.map(async r => {
        const model = { ...r.details, id: r.id, kind: r.kind, listingId: r.listing_id,
          status: r.status, version: r.version, review_note: r.review_note,
          cloud: true, createdAt: r.created_at, photos: [] };
        if (model.mediaPaths?.length)
          model.photos = await listingRead(signedMedia(model.mediaPaths)).catch(() => []);
        return model;
      }));
      if (!current()) return;
      platformState.requests = models;
    }
    if (!current()) return;
    platformState.error = failures.length ? "تم تحميل الحساب، وتعذر تحميل بعض البيانات. " + failures.join(" • ") : "";
    if ("caches" in window) void restoreDevicePushContext().catch(() => {});
  } catch (error) {
    if (current()) {
      platformState.available = false;
      platformState.error = "تعذر تحميل حالة الحساب. " + listingErrorDetail(error);
    }
  }
}

function refreshPlatformView() {
  const page = location.hash.slice(1).split("/")[0];
  if (
    [
      "account",
      "account-pending",
      "favorites",
      "requests",
      "saved-searches",
      "admin",
    ].includes(page) &&
    !document.querySelector('form[data-dirty="true"]') &&
    !document.getElementById("dialog").open
  )
    render();
}
async function toggleFavorite(id) {
  if (!listingUser) {
    await change((s) => {
      s.favorites = s.favorites.includes(id)
        ? s.favorites.filter((x) => x !== id)
        : [...s.favorites, id];
    });
    return;
  }
  if (!platformReady()) throw new Error("الحساب يحتاج موافقة الأدمن.");
  await platformCall(
    currentFavorites().includes(id) ? "favorite_remove" : "favorite_add",
    { id },
  );
  await loadPlatform();
}
async function saveServiceRequest(request) {
  if (!platformReady()) throw new Error("سجل بحساب مفعّل بموافقة الأدمن لإرسال الطلب.");
  const mediaPaths = request.photos?.length
    ? await uploadMedia(request.photos)
    : [];
  const { id, kind, listingId, status, ...details } = request;
  await platformCall("request_add", {
    id,
    kind,
    listingId,
    details: { ...details, photos: [], mediaPaths },
  });
  await loadPlatform();
}
async function cancelServiceRequest(id) {
  const r = currentRequests().find((r) => r.id === id);
  if (!r?.cloud) throw new Error("الطلبات التجريبية للعرض فقط.");
  await platformCall("request_cancel", { id, version: r.version });
  await loadPlatform();
}
function propertyAvailability(p) {
  return (
    { available: "متاح", reserved: "محجوز", sold: "مباع", rented: "مؤجّر" }[
      p.availability
    ] || "متاح"
  );
}
function propertyStatusMarkup(p) {
  return `<div class="property-state state-${esc(p.availability || "available")}">${esc(propertyAvailability(p))}${p.updatedAt ? `<small>آخر تحديث ${new Intl.DateTimeFormat("en-GB", { dateStyle: "short", timeZone: "Asia/Baghdad" }).format(new Date(p.updatedAt))}</small>` : ""}</div>`;
}
function propertyAdminControls(p) {
  const states =
    p.type === "sale"
      ? [
          ["available", "متاح"],
          ["reserved", "محجوز"],
          ["sold", "مباع"],
        ]
      : [
          ["available", "متاح"],
          ["reserved", "محجوز"],
          ["rented", "مؤجّر"],
        ];
  return `${p.cloudRevision ? `<button class="secondary" data-report-property="${esc(p.id)}">الإبلاغ عن الإعلان</button>` : ""}${listingAdmin && p.cloudRevision ? `<form class="platform-availability form-grid" data-property="${esc(p.id)}"><label>حالة العقار<select name="status">${states.map(([v, t]) => `<option value="${v}" ${p.availability === v ? "selected" : ""}>${t}</option>`).join("")}</select></label><button type="submit">تحديث الحالة</button></form>` : ""}`;
}
function platformAccountPage() {
  if (!listingUser)
    return `${head("حسابي")}<div class="panel"><p>تصفح كضيف، أو سجّل حتى تتزامن مفضلتك وطلباتك بين أجهزتك.</p><a class="button" href="#listing-login">تسجيل الدخول</a></div>`;
  const p = platformState.profile;
  return `${head("حسابي ومتابعة الطلبات")}<section class="panel"><h2>${esc(p?.full_name || "حسابي")}</h2><p>${p ? accountStatusLabel(p.status) : "جارٍ تحميل حالة الحساب"}</p>${p?.review_note ? `<p class="note">${esc(p.review_note)}</p>` : ""}${platformState.error ? `<p class="note">${esc(platformState.error)}</p>` : ""}<p>${p?.verified ? "وسيلة الاتصال مؤكدة سابقاً" : "التحقق من البريد والرقم مؤجّل؛ تفعيل الحساب بموافقة الأدمن"}</p><p>صفة الحساب: <strong>${p?.admin ? "أدمن" : "مستخدم"}</strong></p><p>رقم الهاتف: <span dir="ltr">${esc(p?.phone || "غير مسجل")}</span></p><p>البريد المسجّل للتواصل: <span dir="ltr">${esc(contactEmailForDisplay(p) || "غير مسجل")}</span></p><p>المعرّف: ${esc(p?.username || "")} • ${esc(p?.governorate || "")}</p><div class="actions"><button id="platform-refresh" class="secondary">تحديث الحساب</button><button id="listing-logout" class="secondary">خروج</button></div></section><div class="account-shortcuts"><a href="#manage">${icon("home")} إعلاناتي</a><a href="#favorites">${icon("heart")} المفضلة</a><a href="#saved-searches">${icon("search")} بحثي المحفوظ</a><a href="#notifications">${icon("bell")} الإشعارات</a>${listingAdmin ? '<a href="#admin">لوحة الأدمن</a>' : ""}</div><div class="panel"><h3>إشعارات الجهاز</h3><p>فعّلها لهذا الجهاز بعد ربط Firebase.</p><button id="enable-device-push">تفعيل إشعارات الجهاز</button><button class="secondary" id="disable-device-push">إلغاء إشعارات هذا الحساب</button><p id="device-push-status" role="status"></p></div><div class="panel"><h3>البريد والهاتف</h3><p>رسائل التأكيد والاسترجاع مؤجلة حالياً. البيانات المسجلة للتواصل ولا تثبت ملكية الرقم أو البريد.</p><p class="actions"><a class="button secondary" href="privacy.html" target="_blank" rel="noopener">سياسة الخصوصية</a><a class="button secondary" href="delete-account.html" target="_blank" rel="noopener">طلب حذف الحساب</a></p></div><h2>طلباتي</h2><div class="requests-list">${platformState.requests.map(requestCard).join("") || empty("ماكو طلبات مرتبطة بحسابك بعد.")}</div><button class="secondary" id="platform-more-requests">تحميل طلبات أقدم</button>`;
}
function savedSearchesPage() {
  if (!listingUser) return listingLoginRequired();
  return `${head("البحث المحفوظ والتنبيهات")}<p class="note">يصلك إشعار خاص إذا نُشر عقار جديد يطابق الشروط. التفعيل يحتاج حساباً مؤكداً ومقبولاً.</p><form id="saved-search-form" class="panel form-grid"><label>اسم البحث<input name="label" required maxlength="100" placeholder="بيت مناسب للعائلة"></label><label>المحافظة<select name="city"><option value="">الكل</option>${Object.keys(
    authGovernorates,
  )
    .map((c) => `<option>${esc(c)}</option>`)
    .join(
      "",
    )}</select></label><label>المنطقة<input name="district" maxlength="100"></label><label>نوع العقار<select name="type"><option value="">بيع وإيجار</option><option value="sale">بيع</option><option value="rent">إيجار</option></select></label><label>أعلى سعر بالدينار<input name="maxPrice" type="number" min="0" max="999999999999" value="0"></label><label>أقل مساحة م²<input name="minArea" type="number" min="0" max="1000000" value="0"></label><label>أقل عدد غرف<input name="minRooms" type="number" min="0" max="100" value="0"></label><button type="submit">حفظ البحث</button></form><div>${platformState.searches.map((s) => `<article class="panel"><h3>${esc(s.label)}</h3><p>${esc(s.filters.city || "كل المحافظات")} • ${esc(s.filters.district || "كل المناطق")} • ${esc(s.filters.type === "rent" ? "إيجار" : s.filters.type === "sale" ? "بيع" : "بيع وإيجار")}</p><p>حتى ${Number(s.filters.maxPrice) || "أي سعر"} د.ع • المساحة ${Number(s.filters.minArea) || 0} م² فأكثر</p><div class="actions"><button class="secondary" data-search-toggle="${s.id}">${s.enabled ? "إيقاف التنبيه" : "تفعيل التنبيه"}</button><button class="danger" data-search-delete="${s.id}">حذف البحث</button></div></article>`).join("") || empty("ماكو بحث محفوظ بعد.")}</div>`;
}
const adminState = {
  tab: "users",
  offset: 0,
  rows: [],
  error: "",
  loading: false,
};
function platformAdminPage() {
  if (!listingUser) return empty('سجل الدخول بحساب الأدمن أولاً. <a href="#listing-login">تسجيل الدخول</a>');
  if (!listingAdmin) return `<section class="panel"><p>${platformState.error ? esc(platformState.error) : platformState.profile ? "الحساب الحالي لا يملك صلاحية الأدمن." : "لم يكتمل تحميل صلاحية الحساب."}</p><p>المعرّف الحالي: ${esc(platformState.profile?.username || "جارٍ التحميل")}</p><button id="platform-refresh" class="secondary">تحديث حالة الحساب والصلاحية</button></section>`;
  return `${head("لوحة الأدمن")}<div class="platform-tabs">${[
    ["users", "الحسابات"],
    ["listings", "الإعلانات"],
    ["requests", "الطلبات"],
    ["reports", "البلاغات"],
    ["audit", "سجل التعديلات"],
    ["backup", "النسخ الاحتياطي"],
  ]
    .map(
      ([v, t]) =>
        `<button class="${adminState.tab === v ? "selected" : "secondary"}" data-admin-tab="${v}">${t}</button>`,
    )
    .join("")}</div><section id="platform-admin-content"></section>`;
}
async function loadAdminPanel() {
  const target = document.getElementById("platform-admin-content");
  if (!target || !listingAdmin) return;
  const tab = adminState.tab,
    offset = adminState.offset;
  if (tab === "listings") {
    target.innerHTML = `<a href="#manage" class="button">مراجعة الإعلانات والتعديلات وأسباب الرفض</a><div class="property-list">${publicListings.map((p) => `<article class="panel"><h3>${esc(p.title)}</h3>${propertyStatusMarkup(p)}${propertyAdminControls(p)}</article>`).join("")}</div>`;
    return;
  }
  if (tab === "backup") {
    target.innerHTML =
      '<div class="panel"><h2>نسخة قاعدة بيانات التطبيق</h2><p>ملف JSON يشمل العقارات والحسابات والطلبات والمفضلة والبحث والإشعارات والسجل. الصور تبقى بمسارات Storage؛ نسخة الصور الكاملة عبر سكربت الخادم المرفق. كلمات المرور والجلسات غير مشمولة.</p><button id="platform-export">تنزيل نسخة البيانات</button><p id="platform-backup-status" role="status"></p></div>';
    return;
  }
  target.innerHTML = '<p role="status">جارٍ تحميل البيانات…</p>';
  try {
    const rows = await listingRead(platformCall(
      {
        users: "admin_users",
        requests: "requests",
        reports: "admin_reports",
        audit: "admin_audit",
      }[tab],
      { offset },
    ));
    if (
      !target.isConnected ||
      tab !== adminState.tab ||
      offset !== adminState.offset
    )
      return;
    adminState.rows = rows;
    target.innerHTML =
      (rows.map((row) => adminRow(tab, row)).join("") ||
        empty("ماكو بيانات بهذي الصفحة.")) +
      `<div class="actions">${offset ? '<button class="secondary" data-admin-page="prev">السابق</button>' : ""}${rows.length >= { users: 25, reports: 25, requests: 100, audit: 50 }[tab] ? '<button class="secondary" data-admin-page="next">التالي</button>' : ""}</div>`;
  } catch (error) {
    if (target.isConnected && tab === adminState.tab && offset === adminState.offset)
      target.innerHTML = `<p class="note">تعذر تحميل الإدارة. ${esc(listingErrorDetail(error))}</p><button id="platform-admin-retry" class="secondary">إعادة تحميل الطلبات</button>`;
  }
}
function contactEmailForDisplay(profile) {
  const email = String(profile?.contact_email || "").trim();
  return /@accounts[.]dar-wa-emar[.]invalid$/i.test(email) ? "" : email;
}
function accountReviewControls(r) {
  const pending = r.status === "pending";
  const form = `<form class="platform-review-form form-grid" data-kind="account" data-id="${esc(r.id)}" data-current-status="${esc(r.status)}"><label>${pending ? "القرار" : "الحالة الجديدة"}<select name="status" required>${pending ? '<option value="" selected disabled>اختار القرار</option>' : ""}${[
    ["approved", pending ? "موافقة وتفعيل" : "مفعّل"],
    ["rejected", "مرفوض"], ["suspended", "موقوف"],
  ].map(([value, label]) => `<option value="${value}" ${r.status === value ? "selected" : ""}>${label}</option>`).join("")}</select></label><label>سبب الرفض أو الإيقاف<input name="reason" maxlength="1000" placeholder="مطلوب عند الرفض أو الإيقاف"></label><button type="submit">${pending ? "حفظ القرار" : "حفظ تغيير الحالة"}</button></form>`;
  return pending ? `<h4>طلب إنشاء حساب بانتظار قرارك</h4>${form}`
    : `<p class="note">${r.status === "approved" ? "تمت الموافقة على هذا الحساب وتفعيله؛ لا يحتاج موافقة أخرى." : "تمت مراجعة هذا الحساب. تقدر تغيّر حالته عند الحاجة."}</p>${r.review_note ? `<p>ملاحظة الإدارة: ${esc(r.review_note)}</p>` : ""}<details><summary>تغيير حالة الحساب</summary>${form}</details>`;
}
function adminRow(tab, r) {
  if (tab === "audit")
    return `<article class="panel"><strong>${esc(r.action)}</strong><p>${esc(r.target_id || "")} • ${esc(r.created_at)}</p><p>${esc(JSON.stringify(r.details))}</p><small>المنفّذ ${esc(r.actor_id || "")}</small></article>`;
  if (tab === "users" && (r.id === listingUser.id || r.is_admin === true))
    return `<article class="panel"><h3>${esc(r.full_name)} • ${esc(r.username)}</h3><p>الصفة: <strong>أدمن</strong> ${r.id === listingUser.id ? "(حسابك الحالي)" : ""} • ${accountStatusLabel(r.status)}</p><p>الهاتف: <span dir="ltr">${esc(r.phone || "غير مسجل")}</span></p><p>البريد المسجل للتواصل: <span dir="ltr">${esc(contactEmailForDisplay(r) || "غير مسجل")}</span></p><small>صلاحيات هذا الحساب من إعدادات الأدمن؛ الموافقة على حساب مستخدم لا تحوله إلى أدمن.</small></article>`;
  if (tab === "users")
    return `<article class="panel"><h3>${esc(r.full_name)} • ${esc(r.username)}</h3><p>الصفة: <strong>مستخدم</strong> • ${accountStatusLabel(r.status)}</p><p>الهاتف: <span dir="ltr">${esc(r.phone || "غير مسجل")}</span></p><p>البريد المسجل للتواصل: <span dir="ltr">${esc(contactEmailForDisplay(r) || "غير مسجل")}</span></p><p>${r.verified ? "وسيلة الاتصال مؤكدة" : "وسيلة الاتصال غير متحققة — راجع البيانات قبل الموافقة"}</p><p>${esc(r.governorate)} • ${esc(r.address)}</p><p>${esc(r.id)}</p>${accountReviewControls(r)}<form class="dar-reset-form" data-id="${esc(r.id)}"><label>كلمة المرور الجديدة<input type="password" name="password" required minlength="8" autocomplete="new-password"></label><button>إعادة تعيين كلمة المرور</button><p role="status"></p></form></article>`;
  if (tab === "reports")
    return `<article class="panel"><h3>بلاغ عن ${esc(r.listing_id)}</h3><p>${esc(r.reason)}</p><p>${esc(r.status)}</p><form class="platform-review-form form-grid" data-kind="report" data-id="${r.id}"><label>القرار<select name="status"><option value="resolved">تمت المعالجة</option><option value="dismissed">إغلاق البلاغ</option></select></label><label>ملاحظات<input name="reason" maxlength="1000"></label><button>حفظ القرار</button></form></article>`;
  return `<article class="panel"><h3>${esc(r.details?.title || "طلب خدمة")}</h3><p>${esc(r.details?.name)} • ${esc(r.details?.phone)} • ${esc(r.status)}</p><p>${esc(r.details?.description || "")} ${esc(r.details?.date || "")} ${esc(r.details?.time || "")}</p>${r.details?.mediaPaths?.length ? `<button class="secondary" data-request-images="${r.id}">عرض المرفقات</button>` : ""}<form class="platform-review-form form-grid" data-kind="request" data-id="${r.id}" data-version="${r.version}"><label>حالة الطلب<select name="status">${[
    ["pending", "قيد المراجعة"],
    ["confirmed", "مؤكد"],
    ["cancelled", "ملغي"],
    ["done", "مكتمل"],
  ]
    .map(
      ([v, t]) =>
        `<option value="${v}" ${r.status === v ? "selected" : ""}>${t}</option>`,
    )
    .join(
      "",
    )}</select></label><label>ملاحظات<input name="reason" maxlength="1000"></label><button>حفظ الحالة</button></form></article>`;
}
async function exportPlatformBackup() {
  const output = {
    format: "dar-wa-emar-cloud-v9",
    createdAt: new Date().toISOString(),
    tables: {},
  };
  const status = document.getElementById("platform-backup-status");
  for (const table of [
    "profiles",
    "projects",
    "listings",
    "proposals",
    "requests",
    "favorites",
    "searches",
    "reports",
    "notifications",
    "audit",
    "pros",
    "pro_requests",
    "complex_units",
  ]) {
    output.tables[table] = [];
    for (let offset = 0; ; offset += 200) {
      if (status) status.textContent = "تصدير " + table + "…";
      const rows = await platformCall("admin_backup", { table, offset });
      output.tables[table].push(...rows);
      if (rows.length < 200) break;
    }
  }
  download(
    "dar-wa-emar-cloud-" + new Date().toISOString().slice(0, 10) + ".json",
    JSON.stringify(output),
  );
  if (status)
    status.textContent =
      "تم تنزيل النسخة. احفظها بمكان خاص لأنها تشمل بيانات المستخدمين.";
}
function startPlatformSync() {
  setInterval(async () => {
    if (!document.hidden && listingUser && platformState.available) {
      await loadPlatform();
      refreshPlatformView();
    }
  }, 30000);
  document.addEventListener("visibilitychange", async () => {
    if (!document.hidden && listingUser) {
      await loadPlatform();
      refreshPlatformView();
    }
  });
}
document.addEventListener("input", (event) => {
  if (event.target.closest("#saved-search-form,.platform-review-form"))
    event.target.closest("form").dataset.dirty = "true";
});
document.addEventListener("click", async (event) => {
  const b = event.target.closest("button,a");
  if (!b) return;
  try {
    if (b.id === "platform-admin-retry") { await loadAdminPanel(); return; }
    if (b.id === "platform-refresh") {
      await loadPlatform();
      render();
    }
    if (b.id === "platform-export") {
      b.disabled = true;
      try {
        await exportPlatformBackup();
      } finally {
        b.disabled = false;
      }
    }
    if (b.dataset.adminTab) {
      adminState.tab = b.dataset.adminTab;
      adminState.offset = 0;
      render();
    }
    if (b.dataset.adminPage) {
      const size =
        { users: 25, reports: 25, requests: 100, audit: 50 }[adminState.tab] ||
        25;
      adminState.offset = Math.max(
        0,
        adminState.offset + (b.dataset.adminPage === "next" ? size : -size),
      );
      await loadAdminPanel();
    }
    if (b.dataset.searchToggle) {
      const s = platformState.searches.find(
        (s) => s.id === b.dataset.searchToggle,
      );
      await platformCall("search_toggle", { id: s.id, enabled: !s.enabled });
      await loadPlatform();
      render();
    }
    if (b.dataset.searchDelete)
      confirmAction("حذف البحث المحفوظ؟", async () => {
        await platformCall("search_delete", { id: b.dataset.searchDelete });
        await loadPlatform();
      });
    if (b.dataset.reportProperty) {
      if (!platformReady())
        throw new Error("سجل بحساب مؤكد ومفعّل لتقديم بلاغ.");
      modal(
        `<h2>الإبلاغ عن إعلان</h2><form id="report-property-form" data-property="${esc(b.dataset.reportProperty)}" class="form-grid"><label class="full">سبب البلاغ<textarea name="reason" required minlength="3" maxlength="1500"></textarea></label><button>إرسال البلاغ</button></form>`,
      );
    }
    if (b.dataset.requestImages) {
      const row = adminState.rows.find((r) => r.id === b.dataset.requestImages);
      const photos = await signedMedia(row.details.mediaPaths);
      modal(
        '<h2>مرفقات الطلب</h2><div class="upload-preview">' +
          photos.map((s) => photo(s, "مرفق الطلب")).join("") +
          "</div>",
      );
    }
    if (b.id === "platform-more-requests") {
      const rows = await platformCall("requests", {
        offset: platformState.requests.length,
      });
      for (const row of rows) {
        const r = {
          ...row.details,
          id: row.id,
          kind: row.kind,
          listingId: row.listing_id,
          status: row.status,
          version: row.version,
          cloud: true,
          review_note: row.review_note,
          photos: [],
        };
        if (r.mediaPaths?.length)
          r.photos = await signedMedia(r.mediaPaths).catch(() => []);
        platformState.requests.push(r);
      }
      render();
      if (!rows.length) toast("ماكو طلبات أقدم.");
    }
  } catch (error) {
    toast(error.message || "تعذر إكمال العملية.");
  }
});
document.addEventListener("submit", async (event) => {
  const form = event.target;
  if (
    !form.matches(
      "#saved-search-form,.platform-review-form,.platform-availability,#report-property-form,#link-phone-form",
    )
  )
    return;
  event.preventDefault();
  const b = form.querySelector("button");
  if (b.disabled) return;
  b.disabled = true;
  const data = new FormData(form),
    get = (n) => String(data.get(n) || "").trim();
  try {
    if (form.id === "saved-search-form") {
      await platformCall("search_add", {
        label: get("label"),
        filters: {
          city: get("city"),
          district: get("district"),
          type: get("type"),
          maxPrice: Number(get("maxPrice")),
          minArea: Number(get("minArea")),
          minRooms: Number(get("minRooms")),
        },
      });
      await loadPlatform();
      render();
    } else if (form.matches(".platform-review-form")) {
      if (form.dataset.kind === "account") {
        if (!get("status")) { toast("اختار قراراً أولاً."); return; }
        if (form.dataset.currentStatus === get("status")) {
          toast("الحساب بهذه الحالة بالفعل؛ ماكو تغيير للحفظ."); return;
        }
        if (get("status") !== "approved" && get("reason").length < 3) {
          toast("اكتب سبب الرفض أو الإيقاف، ثلاثة أحرف على الأقل."); return;
        }
      }
      const action = {
        account: "admin_account_review",
        request: "admin_request_review",
        report: "admin_report_review",
      }[form.dataset.kind];
      await platformCall(action, {
        id: form.dataset.id,
        status: get("status"),
        reason: get("reason"),
        version: Number(form.dataset.version),
      });
      await loadAdminPanel();
      await refreshNotifications();
    } else if (form.matches(".platform-availability")) {
      const p = publicListings.find((p) => p.id === form.dataset.property);
      await platformCall("admin_availability", {
        id: p.id,
        revision: p.cloudRevision,
        status: get("status"),
      });
      await loadPublicListings();
      render();
    } else if (form.id === "report-property-form") {
      await platformCall("report_add", {
        listingId: form.dataset.property,
        reason: get("reason"),
      });
      document.getElementById("dialog").close();
      toast("تم إرسال البلاغ للأدمن.");
    } else if (form.id === "link-phone-form") {
      if (DAR_PLATFORM_CONFIG.deferContactVerification) throw new Error("تأكيد الرقم مؤجّل حالياً.");
      const phone = authNormalizePhone(get("phone"));
      if (!phone) throw new Error("رقم غير صالح.");
      await cloudResult(listingCloud.auth.updateUser({ phone }));
      authRecovery = {
        kind: "link-phone",
        channel: "phone",
        contact: phone,
        verified: false,
      };
      location.hash = "#verify-code";
    }
  } catch (error) {
    toast(error.message || "تعذر الحفظ.");
  } finally {
    b.disabled = false;
  }
});
let cloudProjects = [];
function currentProjects() {
  return [
    ...cloudProjects,
    ...state.projects.filter((p) => !cloudProjects.some((c) => c.id === p.id)),
  ];
}
async function loadCloudProjects() {
  const rows = [];
  for (let offset = 0; ; offset += 100) {
    const page = await cloudResult(
      listingCloud
        .from("dar_projects")
        .select("id,details,revision")
        .order("id")
        .range(offset, offset + 99),
    );
    rows.push(...page);
    if (page.length < 100) break;
  }
  cloudProjects = await Promise.all(
    rows.map(async (row) => {
      const p = {
        ...row.details,
        id: row.id,
        cloudRevision: row.revision,
        demo: false,
      };
      await hydrateCloudImages(p);
      if (p.beforePath)
        p.before = (await signedMedia([p.beforePath]).catch(() => []))[0] || "";
      return p;
    }),
  );
}
async function saveCloudProject(project) {
  if (!listingAdmin || !platformReady())
    throw new Error("إدارة معرض الأعمال للأدمن المفعّل فقط.");
  const existing = currentProjects().find((p) => p.id === project.id);
  const mediaPaths = project.photos.every((p) => p.startsWith("data:image/"))
    ? await uploadMedia(project.photos)
    : existing?.mediaPaths || [];
  const beforePath = project.before?.startsWith("data:image/")
    ? (await uploadMedia([project.before]))[0]
    : project.before
      ? existing?.beforePath || ""
      : "";
  const { id, photos, before, demo, ...details } = project;
  await platformCall("admin_project_save", {
    id: existing && /^[0-9a-f-]{36}$/i.test(id) ? id : null,
    revision: existing?.cloudRevision || 0,
    details: { ...details, photos: [], mediaPaths, beforePath },
  });
  await loadCloudProjects();
}
const failedPropertyFetches = new Set(),
  pendingPropertyFetches = new Set();
async function ensureCloudProperty(id) {
  if (!id || failedPropertyFetches.has(id) || pendingPropertyFetches.has(id))
    return;
  pendingPropertyFetches.add(id);
  try {
    const row = await cloudResult(
      listingCloud
        .from("dar_listings")
        .select("id,revision,details,availability,updated_at")
        .eq("id", id)
        .maybeSingle(),
    );
    if (!row) {
      failedPropertyFetches.add(id);
      return;
    }
    const p = await hydrateCloudImages({
      ...row.details,
      id: row.id,
      cloudRevision: row.revision,
      availability: row.availability,
      updatedAt: row.updated_at,
    });
    publicListings = publicListings.filter((p) => p.id !== id).concat(p);
  } catch {
    failedPropertyFetches.add(id);
  } finally {
    pendingPropertyFetches.delete(id);
    if (location.hash === "#property/" + id) render();
  }
}
function platformManagePage() {
  if (!listingUser) return listingLoginRequired();
  return `${head("إعلاناتي وإدارة المحتوى")}${platformState.error ? `<p class="note">${esc(platformState.error)}</p>` : ""}${listingDashboard()}<div class="actions">${platformReady() ? '<a class="button" href="#add">أضف عقار</a>' : ""}${listingAdmin ? '<a class="button secondary" href="#admin">لوحة الأدمن</a><a class="button secondary" href="#add-project">أضف مشروع بناء</a>' : ""}</div>${
    listingAdmin
      ? `<h2>معرض أعمالنا</h2><div class="project-list">${cloudProjects.map((p) => projectCard(p, true)).join("") || empty("ماكو مشاريع منشورة بعد.")}</div><h3>أعمال محفوظة بهذا الجهاز</h3><div class="project-list">${
          state.projects
            .filter((p) => !p.demo && !cloudProjects.some((c) => c.id === p.id))
            .map((p) => projectCard(p, true))
            .join("") || empty("لا توجد أعمال محلية غير منشورة.")
        }</div>`
      : ""
  }${dirManageSection()}`;
}
// Refresh expiring image links for long-lived tabs without interrupting forms.
setInterval(async () => {
  if (document.hidden || !listingCloud) return;
  await Promise.all(publicListings.map(hydrateCloudImages));
  await Promise.all(
    cloudProjects.map(async (p) => {
      await hydrateCloudImages(p);
      if (p.beforePath)
        p.before = (await signedMedia([p.beforePath]).catch(() => []))[0] || "";
    }),
  );
  if (
    ["home", "sale", "rent", "property", "projects", "project"].includes(
      location.hash.slice(1).split("/")[0],
    ) &&
    !document.querySelector("#listing-form,#project-form,.auth-form") &&
    !document.getElementById("dialog").open
  )
    render();
}, 25 * 60000);

document.addEventListener('submit', async event => {
  const form = event.target;
  if (!form.matches('.dar-reset-form')) return;
  event.preventDefault();
  const button = form.querySelector('button');
  const status = form.querySelector('[role=status]');
  button.disabled = true;
  try {
    await cloudResult(listingCloud.resetPassword({
      id:form.dataset.id,password:new FormData(form).get('password'),
    }));
    form.reset();
    status.textContent = 'تم تعيين كلمة المرور وإنهاء الجلسات السابقة.';
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});
