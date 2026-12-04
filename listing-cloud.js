"use strict";

const listingCloud = globalThis.supabase?.createClient(
  "https://rxttoxniynhrpgmpwzrg.supabase.co",
  "sb_publishable_3P4_ENEXokPb6mkA8CPL6A_8fQY1hgf"
);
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
  return !listing.cloudRevision || listingAdmin || ownListingIds.includes(listing.id);
}

async function cloudResult(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

async function loadPublicListings() {
  const listings = [];
  for (let offset = 0; ; offset += listingPageSize) {
    const rows = await cloudResult(listingCloud.from("dar_listings")
      .select("id,revision,details")
      .order("id")
      .range(offset, offset + listingPageSize - 1));
    listings.push(...rows.map((row) => ({
      ...row.details, id: row.id, cloudRevision: row.revision,
    })));
    if (rows.length < listingPageSize) break;
  }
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
  listingDashboardError = "";
  listingDashboardPage = page;
  listingHasNextPage = false;
  if (!user) return;

  try {
    const offset = page * listingPageSize;
    const [admin, ids, requests] = await Promise.all([
      cloudResult(listingCloud.rpc("dar_is_admin")),
      cloudResult(listingCloud.rpc("dar_my_listing_ids")),
      cloudResult(listingCloud.from("dar_listing_requests")
        .select("id,listing_id,details,status,created_at,published_id")
        .order("created_at", { ascending: false }).order("id")
        .range(offset, offset + listingPageSize)),
    ]);
    if (request !== listingRefresh) return;
    listingAdmin = admin;
    ownListingIds = ids;
    listingRequests = requests.slice(0, listingPageSize);
    listingHasNextPage = requests.length > listingPageSize;
  } catch {
    if (request === listingRefresh) listingDashboardError = "تعذر تحميل بيانات الإعلانات. حاول مرة ثانية.";
  }
}

async function refreshListingDashboard(page = 0) {
  const { session } = await cloudResult(listingCloud.auth.getSession());
  await loadListingDashboard(session, page);
}

function refreshListingView() {
  const route = location.hash.split("/")[0];
  if (!document.querySelector("#listing-form, #listing-login, #project-form, #quote-form, #settings-form") || route === "#manage") {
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
    setTimeout(async () => {
      await loadListingDashboard(session);
      refreshListingView();
    }, 0);
  });
  try {
    await loadPublicListings();
  } catch {
    listingCloudError = "تعذر تحميل الإعلانات المنشورة حالياً.";
  }
  refreshListingView();
}

function listingLogin() {
  return `${head("الدخول إلى الإعلانات")}<form class="panel form-grid" id="listing-login">
    ${formField("email", "البريد الإلكتروني", "", "email", "required autocomplete=email")}
    ${formField("password", "كلمة المرور", "", "password", "required minlength=8 autocomplete=current-password")}
    <button type="submit" value="login">تسجيل الدخول</button>
    <button type="submit" class="secondary" value="signup">إنشاء حساب</button>
  </form>`;
}

function listingDashboard() {
  if (!listingUser) {
    return `<div class="panel"><p>سجّل الدخول حتى ترسل إعلاناً أو تعديلاً وتتابع الموافقة.</p>
      <a class="button" href="#listing-login">الدخول إلى الإعلانات</a></div>`;
  }
  const statuses = { pending: "بانتظار الموافقة", approved: "تمت الموافقة", rejected: "مرفوض" };
  const rows = listingRequests.map((row) => {
    const item = row.details;
    return `<article class="panel"><h3>${esc(item.title)}</h3>
      <p>${row.listing_id ? "طلب تعديل" : "إعلان جديد"} • ${statuses[row.status]}</p>
      <p>${esc(item.city)} • ${esc(item.district)} • ${shortPrice(item.price, item.type)}</p>
      <details><summary>عرض تفاصيل الطلب</summary>
        <p>${esc(item.description)}</p><p>${esc(item.phone)}</p>
        <p>${localNumber(item.area)} م² • ${item.rooms} غرف • ${item.baths} حمامات • ${item.floors} طوابق</p>
        <p>${item.furnished ? "مفروش" : "غير مفروش"}</p>
        <a href="https://www.openstreetmap.org/?mlat=${item.lat}&mlon=${item.lon}#map=16/${item.lat}/${item.lon}" target="_blank" rel="noopener">معاينة الموقع</a>
        <div class="upload-preview">${item.photos.map((src) => `<div class="upload-item">${photo(src, item.title)}</div>`).join("")}</div>
      </details>
      ${row.published_id ? `<a class="text-link" href="#property/${esc(row.published_id)}">الإعلان المنشور</a>` : ""}
      ${listingAdmin && row.status === "pending" ? `<div class="wizard-actions">
        <button data-listing-review="${row.id}" data-approve="yes">موافقة ونشر</button>
        <button class="danger" data-listing-review="${row.id}">رفض الطلب</button></div>` : ""}
    </article>`;
  });
  const editable = publicListings.filter(canProposeEdit);
  return `<div class="panel">
    <h2>${listingAdmin ? "مراجعة الإعلانات والتعديلات" : "متابعة إعلاناتي"}</h2>
    <p>${esc(listingUser.email)}</p>
    <div class="wizard-actions"><button class="secondary" data-listing-page="0">تحديث الطلبات</button>
      <button class="secondary" id="listing-logout">خروج</button></div></div>
    ${listingDashboardError ? `<p class="note">${listingDashboardError}</p>` : rows.join("") || empty("ماكو طلبات إعلانات بعد")}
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
  if (proposal.photos.some((src) => !src.startsWith("data:image/"))) {
    throw new Error("أضف صور العقار الأصلية حتى ترسله للمراجعة.");
  }
  await cloudResult(listingCloud.rpc("dar_submit_listing", {
    listing: existing?.cloudRevision ? existing.id : null,
    expected_revision: existing?.cloudRevision ?? null,
    proposal,
  }));
  await refreshListingDashboard();
}

document.addEventListener("submit", async (event) => {
  const form = event.target;
  if (form.id !== "listing-login") return;
  event.preventDefault();
  const button = event.submitter;
  const controls = Array.from(form.querySelectorAll("button"));
  if (controls.some((control) => control.disabled)) return;
  controls.forEach((control) => { control.disabled = true; });
  const credentials = { email: form.elements.email.value.trim(), password: form.elements.password.value };
  try {
    const signup = button?.value === "signup";
    const { session } = await cloudResult(signup
      ? listingCloud.auth.signUp({
          ...credentials,
          options: { emailRedirectTo: location.origin + location.pathname },
        })
      : listingCloud.auth.signInWithPassword(credentials));
    if (signup && !session) {
      form.reset();
      toast("افتح رسالة التأكيد بالإيميل، وبعدها سجّل الدخول.");
      return;
    }
    await loadListingDashboard(session);
    location.hash = returnAfterListingLogin;
    returnAfterListingLogin = "#manage";
  } catch (error) {
    toast("تعذر إكمال الدخول. " + error.message);
  } finally {
    controls.forEach((control) => { control.disabled = false; });
  }
});

document.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button || (!button.dataset.listingReview && button.dataset.listingPage == null && button.id !== "listing-logout")) return;
  if (button.disabled) return;
  button.disabled = true;
  try {
    if (button.dataset.listingReview) {
      const approve = button.dataset.approve === "yes";
      await cloudResult(listingCloud.rpc("dar_review_listing", {
        request_id: button.dataset.listingReview,
        approve,
      }));
      await refreshListingDashboard(listingDashboardPage);
      try { await loadPublicListings(); } catch {
        listingCloudError = "تعذر تحديث قائمة الإعلانات المنشورة.";
      }
      toast(approve ? "تمت الموافقة والنشر." : "تم رفض الطلب.");
    } else if (button.id === "listing-logout") {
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
