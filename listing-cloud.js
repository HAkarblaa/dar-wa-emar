"use strict";

const listingCloud = createDarClient("https://dar.hakrb.cc");
let publicListings = [];
let listingUser = null;
let listingAdmin = false;
let ownListingIds = [];
let listingRequests = [];
let listingCloudError = "";
let listingDashboardError = "";
let listingRefresh = 0;
let listingDashboardPage = 0;
let listingHasNextPage = false;
const listingPageSize = 10;

function allListings() {
  return [...publicListings, ...state.listings];
}

function canProposeEdit(listing) {
  return (
    !listing.cloudRevision || listingAdmin || ownListingIds.includes(listing.id)
  );
}

async function cloudResult(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

async function invokeAccountAuth(body) {
  return cloudResult(listingCloud.account(body));
}

async function listingRead(task, timeoutMs = 15000) {
  let timer;
  try {
    return await Promise.race([Promise.resolve(task), new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error("تأخر الاتصال؛ أعد تحميل البيانات.")), timeoutMs);
    })]);
  } finally { clearTimeout(timer); }
}
function listingErrorDetail(error) {
  return [error?.code, error?.message || "تحقق من الاتصال والإعدادات"].filter(Boolean).join(": ").slice(0, 350);
}

async function loadPublicListings() {
  const listings = [];
  for (let offset = 0; ; offset += listingPageSize) {
    const rows = await cloudResult(
      listingCloud
        .from("dar_listings")
        .select("id,revision,details,availability,updated_at")
        .order("id")
        .range(offset, offset + listingPageSize - 1),
    );
    listings.push(
      ...rows.map((row) => ({
        ...row.details,
        id: row.id,
        cloudRevision: row.revision,
        availability: row.availability,
        updatedAt: row.updated_at,
      })),
    );
    if (rows.length < listingPageSize) break;
  }
  await Promise.all(listings.map(hydrateCloudImages));
  publicListings = listings;
  listingCloudError = "";
}

async function loadListingDashboard(session, page = 0) {
  const request = ++listingRefresh;
  const user = session?.user ?? null;
  if (user?.id !== listingUser?.id) {
    listingAdmin = false;
    ownListingIds = [];
    listingRequests = [];
  }
  listingUser = user;
  resetNotificationIdentity(user?.id);
  resetPlatformIdentity(user?.id);
  listingDashboardError = "";
  listingDashboardPage = page;
  listingHasNextPage = false;
  if (!user) return;

  const offset = page * listingPageSize;
  const errors = [];
  const current = () => request === listingRefresh && listingUser?.id === user.id;
  await Promise.all([
    listingRead(cloudResult(listingCloud.rpc("dar_is_admin"))).then(admin => {
      if (current()) listingAdmin = admin === true;
    }).catch(error => {
      if (current() && platformState.identity === user.id && platformState.profile?.id === user.id)
        listingAdmin = platformState.profile.admin === true;
      errors.push("صلاحية الإدارة: " + listingErrorDetail(error));
    }),
    listingRead(cloudResult(listingCloud.rpc("dar_my_listing_ids"))).then(ids => {
      if (current()) ownListingIds = Array.isArray(ids) ? ids : [];
    }).catch(error => { errors.push("قائمة إعلاناتي: " + listingErrorDetail(error)); }),
    listingRead(cloudResult(listingCloud.from("dar_listing_requests")
      .select("id,listing_id,details,status,created_at,published_id,review_note")
      .order("created_at", { ascending: false }).order("id")
      .range(offset, offset + listingPageSize))).then(requests => {
        if (!current()) return;
        listingRequests = requests.slice(0, listingPageSize);
        listingHasNextPage = requests.length > listingPageSize;
      }).catch(error => { errors.push("طلبات الإعلانات: " + listingErrorDetail(error)); }),
  ]);
  if (current()) listingDashboardError = errors.length
    ? "تعذر تحميل جزء من بيانات الإعلانات. " + errors.join(" • ") : "";

}

async function refreshListingDashboard(page = 0) {
  const { session } = await cloudResult(listingCloud.auth.getSession());
  await loadListingDashboard(session, page);
  await loadDirectoryAccount();
}

function refreshListingView() {
  const route = location.hash.split("/")[0];
  if (
    !document.querySelector(
      "#listing-form, #pro-form, #unit-form, .auth-form, #project-form, #quote-form, #settings-form, #notification-compose[data-dirty], #notification-preferences[data-dirty], #saved-search-form[data-dirty], .platform-review-form[data-dirty]",
    ) ||
    route === "#manage"
  ) {
    const position = window.scrollY;
    render();
    window.scrollTo(0, position);
  }
}

async function startListingCloud() {
  if (!listingCloud) {
    listingCloudError = "تعذر تشغيل خدمة الإعلانات.";
    refreshListingView();
    return;
  }
  listingCloud.auth.onAuthStateChange((_event, session) => {
    if (_event === "PASSWORD_RECOVERY") {
      authRecovery = {
        kind: "recovery",
        verified: true,
        channel: "email",
        contact: session?.user?.email || "",
      };
      location.hash = "#reset-password";
    }
    setTimeout(async () => {
      await loadListingDashboard(session);
      await loadPlatform();
      await loadDirectoryAccount();
      await refreshNotifications();
      refreshListingView();
    }, 0);
  });
  try {
    await loadPublicListings();
  } catch {
    listingCloudError = "تعذر تحميل الإعلانات المنشورة حالياً.";
  }
  await loadDirectory();
  try {
    await loadCloudProjects();
  } catch {
    platformState.error = "تعذر تحميل معرض الأعمال. تأكد من ملف منصة v9.";
  }
  refreshListingView();
}

function listingLogin() {
  return authLoginView();
}

function listingDashboard() {
  if (!listingUser) {
    return `<div class="panel"><p>سجّل الدخول حتى ترسل إعلاناً أو تعديلاً وتتابع الموافقة.</p>
      <a class="button" href="#listing-login">الدخول إلى الإعلانات</a></div>`;
  }
  const statuses = {
    pending: "بانتظار الموافقة",
    approved: "تمت الموافقة",
    rejected: "مرفوض",
  };
  const rows = listingRequests.map((row) => {
    const item = row.details;
    return `<article class="panel"><h3>${esc(item.title)}</h3>
      <p>${row.listing_id ? "طلب تعديل" : "إعلان جديد"} • ${statuses[row.status]}</p>
      <p>${esc(item.city)} • ${esc(item.district)} • ${shortPrice(item.price, item.type)}</p>
      <details><summary>عرض تفاصيل الطلب</summary>
        <p>${esc(item.description)}</p>${row.review_note ? `<p class="note">ملاحظة المراجعة: ${esc(row.review_note)}</p>` : ""}<p>${esc(item.phone)}</p>
        <p>${localNumber(item.area)} م² • ${item.rooms} غرف • ${item.baths} حمامات • ${item.floors} طوابق</p>
        <p>${item.furnished ? "مفروش" : "غير مفروش"}</p>
        <a href="https://www.openstreetmap.org/?mlat=${item.lat}&mlon=${item.lon}#map=16/${item.lat}/${item.lon}" target="_blank" rel="noopener">معاينة الموقع</a>
        <div class="upload-preview">${(item.photos || []).map((src) => `<div class="upload-item">${photo(src, item.title)}</div>`).join("")}</div>
      </details>
      ${row.published_id ? `<a class="text-link" href="#property/${esc(row.published_id)}">الإعلان المنشور</a>` : ""}
      ${
        listingAdmin && row.status === "pending"
          ? `<div class="wizard-actions">
        <button data-listing-review="${row.id}" data-approve="yes">موافقة ونشر</button>
        <button class="danger" data-listing-review="${row.id}">رفض الطلب</button></div>`
          : ""
      }
    </article>`;
  });
  const editable = publicListings.filter(canProposeEdit);
  return `<div class="panel">
    <h2>${listingAdmin ? "مراجعة الإعلانات والتعديلات" : "متابعة إعلاناتي"}</h2>
    ${listingAdmin ? '<a class="button secondary" href="#notifications">إرسال إشعار وإدارة الإشعارات</a>' : ""}
    <p>${esc(platformState.profile?.username || "حسابي")}</p>
    <div class="wizard-actions"><button class="secondary" data-listing-page="0">تحديث الطلبات</button>
      <button class="secondary" id="listing-logout">خروج</button></div></div>
    ${listingDashboardError ? `<p class="note">${esc(listingDashboardError)}</p>` : rows.join("") || empty("ماكو طلبات إعلانات بعد")}
    <div class="wizard-actions">
      ${listingDashboardPage > 0 ? `<button class="secondary" data-listing-page="${listingDashboardPage - 1}">السابق</button>` : ""}
      ${listingHasNextPage ? `<button class="secondary" data-listing-page="${listingDashboardPage + 1}">التالي</button>` : ""}
    </div>
    ${editable.length ? `<h2>الإعلانات المنشورة</h2><div class="property-list">${editable.map((item) => listingCard(item, true)).join("")}</div>` : ""}`;
}

let returnAfterListingLogin = "#manage";

function listingLoginRequired() {
  returnAfterListingLogin = location.hash || "#add";
  return `<div class="panel"><p>سجّل الدخول حتى ترسل الإعلان للمراجعة.</p>
    <a class="button" href="#listing-login">الدخول إلى الإعلانات</a></div>`;
}

async function submitListingForReview(existing, draft) {
  const { id, demo, ...proposal } = draft;
  if (new TextEncoder().encode(JSON.stringify(proposal)).length > 4800000) {
    throw new Error("حجم الصور كبير. جرّب عدد صور أقل.");
  }
  if (!platformReady()) throw new Error("الحساب يحتاج موافقة الأدمن.");
  const hasNewImages = proposal.photos.every((src) =>
    src.startsWith("data:image/"),
  );
  if (hasNewImages) proposal.mediaPaths = await uploadMedia(proposal.photos);
  else if (existing?.mediaPaths?.length) {
    if (existing.photoError)
      throw new Error(
        "تعذر تحميل الصور الحالية. حدّث الصفحة قبل تعديل الإعلان.",
      );
    proposal.mediaPaths = existing.mediaPaths.filter((path, index) =>
      proposal.photos.includes(existing.photos[index]),
    );
    // Legacy validator receives compressed fallback data; published JSON uses Storage paths.
    proposal.photos = await Promise.all(
      proposal.photos.map(async (url) => {
        const blob = await (await fetch(url)).blob();
        return await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
      }),
    );
  } else throw new Error("أضف صور العقار الأصلية لإرسال الطلب.");
  await cloudResult(
    listingCloud.rpc("dar_submit_listing", {
      listing: existing?.cloudRevision ? existing.id : null,
      expected_revision: existing?.cloudRevision ?? null,
      proposal,
    }),
  );
  await refreshListingDashboard();
}

document.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (
    !button ||
    (!button.dataset.listingReview &&
      button.dataset.listingPage == null &&
      button.id !== "listing-logout")
  )
    return;
  if (button.disabled) return;
  button.disabled = true;
  try {
    if (button.dataset.listingReview) {
      const approve = button.dataset.approve === "yes";
      let reason = "";
      if (!approve) {
        reason = prompt("سبب رفض الإعلان أو التعديل:") || "";
        if (reason.trim().length < 3)
          throw new Error("اكتب سبب الرفض بثلاثة أحرف على الأقل.");
      }
      await platformCall("admin_listing_review", {
        id: button.dataset.listingReview,
        approve,
        reason,
      });
      await refreshListingDashboard(listingDashboardPage);
      await refreshNotifications();
      try {
        await loadPublicListings();
      } catch {
        listingCloudError = "تعذر تحديث قائمة الإعلانات المنشورة.";
      }
      toast(approve ? "تمت الموافقة والنشر." : "تم رفض الطلب.");
    } else if (button.id === "listing-logout") {
      await removeDevicePush().catch(() => {});
      await cloudResult(listingCloud.auth.signOut({ scope: "local" }));
      await loadListingDashboard(null);
    } else {
      await refreshListingDashboard(Number(button.dataset.listingPage));
    }
    refreshListingView();
  } catch (error) {
    toast("تعذر إكمال العملية. " + error.message);
  } finally {
    button.disabled = false;
  }
});
