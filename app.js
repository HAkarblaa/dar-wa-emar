"use strict";
const $ = (selector) => document.querySelector(selector);
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
const money = (value) =>
  new Intl.NumberFormat("ar-IQ").format(Number(value)) + " د.ع";
const uid = () =>
  crypto.randomUUID
    ? crypto.randomUUID()
    : Date.now().toString(36) + Math.random().toString(36).slice(2);
const dbName = "dar-wa-emar-v1";
let db,
  state,
  saving = false;
const defaults = () => ({
  version: 1,
  referenceDesign: 2,
  profile: {
    name: "",
    phone: "",
  },
  settings: {
    phone: "",
    about: "البناء والترميم والتشطيبات، من التخطيط إلى تسليم المشروع.",
  },
  favorites: [],
  requests: [
    {
      id: "sample-quote",
      kind: "quote",
      title: "طلب تسعير تشطيبات",
      listingId: "",
      name: "مستخدم تجريبي",
      phone: "07000000000",
      city: "كربلاء",
      area: 200,
      description: "طلب تجريبي يوضح متابعة تسعير التشطيبات.",
      date: "",
      time: "",
      photos: [],
      status: "local",
      createdAt: "2026-12-01T00:00:00.000Z",
      demo: true,
    },
    {
      id: "sample-visit",
      kind: "visit",
      title: "معاينة بيت في حي الحسين",
      listingId: "demo-1",
      name: "مستخدم تجريبي",
      phone: "07000000000",
      city: "كربلاء",
      area: 200,
      description: "",
      date: "2026-12-05",
      time: "16:00",
      photos: [],
      status: "local",
      createdAt: "2026-12-01T00:00:00.000Z",
      demo: true,
    },
  ],
  listings: [
    {
      id: "demo-1",
      title: "بيت حديث في حي الحسين",
      type: "sale",
      price: 245000000,
      area: 200,
      rooms: 4,
      baths: 3,
      floors: 2,
      furnished: false,
      city: "كربلاء",
      district: "حي الحسين",
      lat: 32.6178,
      lon: 44.0115,
      phone: "",
      description:
        "بيت حديث بتصميم عصري، صالة استقبال ومطبخ واسع، غرف نوم مريحة وواجهة حجرية. بيانات وصور توضيحية يمكنك استبدالها بعقاراتك من إدارة المحتوى.",
      photos: [
        "house-main.jpg",
        "rent-interior.jpg",
        "facade.jpg",
        "project-interior.jpg",
      ],
      demo: true,
    },
    {
      id: "demo-2",
      title: "دار في حي الموظفين",
      type: "sale",
      price: 310000000,
      area: 250,
      rooms: 5,
      baths: 3,
      floors: 2,
      furnished: false,
      city: "كربلاء",
      district: "حي الموظفين",
      lat: 32.6048,
      lon: 44.0238,
      phone: "",
      description:
        "بيت حديث بتصميم عصري، صالة استقبال ومطبخ واسع، غرف نوم مريحة وواجهة حجرية. بيانات وصور توضيحية يمكنك استبدالها بعقاراتك من إدارة المحتوى.",
      photos: ["house-second.jpg", "house-main.jpg", "rent-interior.jpg"],
      demo: true,
    },
    {
      id: "demo-3",
      title: "بيت عائلي في حي النقيب",
      type: "rent",
      price: 750000,
      area: 180,
      rooms: 3,
      baths: 2,
      floors: 2,
      furnished: true,
      city: "كربلاء",
      district: "حي النقيب",
      lat: 32.6255,
      lon: 44.0342,
      phone: "",
      description:
        "بيت حديث بتصميم عصري، صالة استقبال ومطبخ واسع، غرف نوم مريحة وواجهة حجرية. بيانات وصور توضيحية يمكنك استبدالها بعقاراتك من إدارة المحتوى.",
      photos: ["rent-house.jpg", "rent-interior.jpg", "house-main.jpg"],
      demo: true,
    },
    {
      id: "demo-4",
      title: "دار في حي الحر",
      type: "rent",
      price: 600000,
      area: 200,
      rooms: 4,
      baths: 2,
      floors: 2,
      furnished: false,
      city: "كربلاء",
      district: "حي الحر",
      lat: 32.6312,
      lon: 43.9945,
      phone: "",
      description:
        "بيت حديث بتصميم عصري، صالة استقبال ومطبخ واسع، غرف نوم مريحة وواجهة حجرية. بيانات وصور توضيحية يمكنك استبدالها بعقاراتك من إدارة المحتوى.",
      photos: ["rent-interior.jpg", "rent-house.jpg"],
      demo: true,
    },
    {
      id: "demo-5",
      title: "دار عائلية في المنصور",
      type: "sale",
      price: 450000000,
      area: 300,
      rooms: 5,
      baths: 3,
      floors: 2,
      furnished: false,
      city: "بغداد",
      district: "المنصور",
      lat: 33.318,
      lon: 44.345,
      phone: "",
      description:
        "بيت حديث بتصميم عصري، صالة استقبال ومطبخ واسع، غرف نوم مريحة وواجهة حجرية. بيانات وصور توضيحية يمكنك استبدالها بعقاراتك من إدارة المحتوى.",
      photos: ["facade.jpg", "house-main.jpg", "rent-interior.jpg"],
      demo: true,
    },
  ],
  projects: [
    {
      id: "project-1",
      title: "بناء دار سكنية",
      category: "بناء",
      city: "كربلاء",
      area: 240,
      duration: 8,
      description:
        "مشروع بناء دار سكنية من الأساسات إلى التشطيبات، مع واجهة حجرية وأعمال داخلية. هذا مشروع تجريبي لعرض ترتيب الصور ومراحل التنفيذ.",
      photos: [
        "project-after.jpg",
        "rent-interior.jpg",
        "facade.jpg",
        "project-interior.jpg",
      ],
      before: "project-before.jpg",
      demo: true,
    },
    {
      id: "project-2",
      title: "تشطيب واجهة حجرية",
      category: "تشطيبات",
      city: "بغداد • الكرادة",
      area: 200,
      duration: 3,
      description:
        "نموذج لعرض أعمال تشطيب الواجهات والإكساء بالحجر مع الإنارة الخارجية.",
      photos: ["facade.jpg", "house-main.jpg", "rent-interior.jpg"],
      before: "",
      demo: true,
    },
    {
      id: "project-3",
      title: "تجديد بيت عائلي",
      category: "ترميم",
      city: "بغداد • الجادرية",
      area: 180,
      duration: 2,
      description: "نموذج لعرض أعمال الترميم والديكور الداخلي وتحديث البيت.",
      photos: ["project-interior.jpg", "rent-interior.jpg", "house-main.jpg"],
      before: "",
      demo: true,
    },
  ],
});
function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("data");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}
function readState() {
  return new Promise((resolve, reject) => {
    const request = db.transaction("data").objectStore("data").get("state");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
function writeState(value) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("data", "readwrite");
    tx.objectStore("data").put(value, "state");
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
    tx.onerror = () => reject(tx.error);
  });
}
async function change(mutator) {
  if (saving) throw new Error("انتظر اكتمال الحفظ الحالي");
  saving = true;
  try {
    const next = await new Promise((resolve, reject) => {
      const tx = db.transaction("data", "readwrite");
      const store = tx.objectStore("data");
      const request = store.get("state");
      let updated;
      request.onsuccess = () => {
        try {
          updated = request.result || structuredClone(state);
          mutator(updated);
          store.put(updated, "state");
        } catch (error) {
          tx.abort();
          reject(error);
        }
      };
      tx.oncomplete = () => resolve(updated);
      tx.onabort = () => reject(tx.error || new Error("لم يكتمل الحفظ"));
      tx.onerror = () => reject(tx.error);
    });
    state = next;
  } finally {
    saving = false;
  }
}
function toast(message) {
  $("#toast").textContent = message;
  $("#toast").style.display = "block";
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => ($("#toast").style.display = "none"), 4000);
}
function modal(html) {
  $("#dialog-content").innerHTML = html;
  $("#dialog").showModal();
}
$("#close-dialog").onclick = () => $("#dialog").close();
function safePhoto(source) {
  if (source === "icon.svg") return source;
  try {
    const u = new URL(source);
    if (
      u.origin === "https://dar.hakrb.cc" &&
      u.pathname.startsWith("/media/") &&
      u.pathname.endsWith(".jpg")
    )
      return source;
  } catch {}
  return /^(?:assets\/)?[\w.-]+\.(?:jpe?g|png|webp)$/i.test(source) ||
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(source)
    ? source
    : "icon.svg";
}
function photo(source, alt, extra = "") {
  return `<img src="${esc(safePhoto(source))}" alt="${esc(alt)}" loading="lazy" ${extra}>`;
}
function listingCard(item, tools = false) {
  const saved = currentFavorites().includes(item.id);
  const rent = item.type === "rent";
  return `<article class="property-card ${rent ? "rental-card" : ""}"><div class="property-photo"><a href="#property/${esc(item.id)}">${photo(item.photos[0], item.title)}</a><button class="favorite ${saved ? "saved" : ""}" data-favorite="${esc(item.id)}" aria-label="تبديل المفضلة" aria-pressed="${saved}">${icon("heart")}</button>${rent ? `<span class="furnished-badge">${icon("sofa")}${item.furnished ? "مفروش" : "غير مفروش"}</span>` : ""}</div><div class="property-content"><h3><a href="#property/${esc(item.id)}">${icon("home", "gold")}${esc(item.title)}</a></h3>${propertyStatusMarkup(item)}<div class="property-price">${shortPrice(item.price, item.type)}</div><div class="property-specs"><span>${icon("area")}<small>المساحة</small><b>${localNumber(item.area)} م²</b></span><span>${icon("bed")}<small>غرف النوم</small><b>${localNumber(item.rooms)}</b></span></div><p class="property-place">${icon("pin")}${esc(item.city)} • ${esc(item.district)}</p><a class="button" href="#property/${esc(item.id)}">عرض التفاصيل</a>${rent ? `<button class="button visit-card" data-visit="${esc(item.id)}">${icon("calendar")} طلب معاينة</button>` : ""}</div>${tools ? `<div class="item-tools"><a class="button secondary" href="#edit/${esc(item.id)}">${icon("edit")} تعديل</a>${item.cloudRevision ? "" : `<button class="danger" data-delete-listing="${esc(item.id)}">حذف من الجهاز</button>`}</div>` : ""}</article>`;
}
function projectCard(item, tools = false) {
  const cover =
    item.demo && item.category === "بناء" && item.before
      ? item.before
      : item.photos[0];
  return `<article class="project-card"><a class="project-photo" href="#project/${esc(item.id)}">${photo(cover, item.title)}</a><div class="project-content"><span class="available">${icon("check")} مشروع مكتمل${item.demo ? " • نموذج" : ""}</span><h3>${esc(item.title)}</h3><p class="muted">${icon("pin", "gold")}${esc(item.city)}</p><a href="#project/${esc(item.id)}" class="button">تفاصيل المشروع</a></div>${tools ? `<div class="item-tools"><a class="button secondary" href="#edit-project/${esc(item.id)}">تعديل</a><button class="danger" data-delete-project="${esc(item.id)}">حذف</button></div>` : ""}</article>`;
}
const empty = (text) => `<div class="empty">${esc(text)}</div>`;
function head(title, sub = "") {
  return `<div class="page-heading"><h1>${title}</h1>${sub ? `<p class="muted">${sub}</p>` : ""}</div>`;
}
function home() {
  const selected =
    allListings().find(
      (p) =>
        p.type === "sale" &&
        (!p.availability || p.availability === "available"),
    ) ||
    allListings().find(
      (p) => !p.availability || p.availability === "available",
    );
  return `<section class="home-hero"><div><h1>هلا بيك في<br>عقارات</h1><p>بيوت للبيع والإيجار في محافظات العراق، وخدمات بناء وترميم وتشطيبات.</p></div></section><form id="hero-search" class="home-search"><input name="q" aria-label="ابحث عن عقار" placeholder="ابحث عن عقار في أي محافظة..."><button aria-label="بحث">${icon("search")}</button></form><div class="home-shortcuts home-shortcuts-8"><a href="#sale">${icon("home")}<span>شراء</span></a><a href="#rent">${icon("key")}<span>إيجار</span></a><a href="#complexes">${icon("buildings")}<span>المجمعات السكنية</span></a><a href="#add">${icon("plus")}<span>أضف إعلان</span></a><a href="#pros/crafts">${icon("tools")}<span>الأسطوات</span></a><a href="#pros/engineering">${icon("compass")}<span>مهندسون ومقاولون</span></a><a href="#pros/materials">${icon("layers")}<span>مواد البناء</span></a><a href="#projects">${icon("crane")}<span>أعمالنا</span></a></div><a class="button secondary nearby-home-link" href="#map">${icon("target")} الخريطة: عقارات وأسطوات ومجمعات قريبة منك</a><a class="button nearby-home-link" href="#pro-join">${icon("user")} سجّل خدمتك (أسطة، مهندس، محل، مجمع)</a><div class="section-title"><h2>بيوت مختارة</h2><a href="#sale">عرض الكل</a></div><div class="home-property">${selected ? listingCard(selected) : empty("أضف أول عقار من إدارة المحتوى")}</div><a href="#quote" class="construction-banner"><div><h2>${icon("crane")} خدمات البناء</h2><span class="button">استعرض خدماتنا</span></div><img src="construction-banner.jpg" alt="أعمال بناء"></a><div class="home-more"><div class="section-title"><h2>آخر أعمالنا</h2><a href="#projects">كل المشاريع</a></div><div class="project-list">${currentProjects()
    .slice(0, 2)
    .map((p) => projectCard(p))
    .join("")}</div></div>`;
}
function listings(type) {
  const rent = type === "rent";
  const cities = allListings().map((p) => p.city);
  const searchParams = new URLSearchParams(location.hash.split("?")[1] || "");
  const query = searchParams.get("q") || "";
  const citySelection = searchParams.get("city") || "";
  return `${head(rent ? "بيوت للإيجار" : "بيوت للبيع")}<form id="filters" class="property-filters compact"><div class="location-row"><label class="location-select">${icon("pin", "gold")}<select name="city" aria-label="المحافظة"><option value="">كل المحافظات</option>${provinceOptions(citySelection, cities)}</select></label><button type="button" id="show-filters">${icon("filter")} تصفية</button><a class="map-link" href="#map">${icon("map")} الخريطة</a></div><label class="availability-filter">حالة العقار<select name="availability"><option value="available">متاح</option><option value="reserved">محجوز</option><option value="${rent ? "rented" : "sold"}">${rent ? "مؤجّر" : "مباع"}</option><option value="">الكل</option></select></label><div class="results-title"><h2>${icon("home", "gold")} نتائج البحث</h2><span id="results-count"></span></div><div class="filter-grid"><label>السعر<select name="price" aria-label="أعلى سعر"><option value="">السعر</option>${(rent ? [500000, 750000, 1000000, 1500000] : [200000000, 300000000, 500000000, 1000000000]).map((p) => `<option value="${p}">حتى ${shortPrice(p)}</option>`).join("")}</select></label><label>المساحة<select name="area" aria-label="أقل مساحة"><option value="">المساحة</option><option value="150">١٥٠ م² فأكثر</option><option value="200">٢٠٠ م² فأكثر</option><option value="250">٢٥٠ م² فأكثر</option></select></label><label>${rent ? "التأثيث" : "غرف النوم"}<select name="extra" aria-label="${rent ? "التأثيث" : "عدد الغرف"}"><option value="">${rent ? "الكل" : "غرف النوم"}</option>${rent ? '<option value="yes">مفروش</option><option value="no">غير مفروش</option>' : '<option value="3">٣ فأكثر</option><option value="4">٤ فأكثر</option><option value="5">٥ فأكثر</option>'}</select></label></div><label class="search-with-icon">${icon("search")}<input name="q" value="${esc(query)}" placeholder="اسم العقار أو المنطقة" aria-label="بحث"></label>${rent ? '<div class="rent-options"><button type="button" class="selected" data-furnished="">الكل</button><button type="button" data-furnished="yes">' + icon("sofa") + ' مفروش</button><button type="button" data-furnished="no">' + icon("sofa") + " غير مفروش</button><span>الإيجار الشهري</span></div>" : ""}</form><div class="property-list ${rent ? "rental-list" : ""}" id="results"></div><p class="demo-footnote">صور وأسعار توضيحية • تقدر تضيف وتعدل عقاراتك من حسابي</p>`;
}
function filterListings(type) {
  const form = document.getElementById("filters");
  const f = Object.fromEntries(new FormData(form));
  const rows = allListings().filter(
    (i) =>
      i.type === type &&
      (!f.availability || (i.availability || "available") === f.availability) &&
      (!f.q || `${i.title} ${i.city} ${i.district}`.includes(f.q.trim())) &&
      (!f.city || provinceKey(i.city) === provinceKey(f.city)) &&
      (!f.price || i.price <= Number(f.price)) &&
      (!f.area || i.area >= Number(f.area)) &&
      (!f.extra ||
        (type === "rent"
          ? i.furnished === (f.extra === "yes")
          : i.rooms >= Number(f.extra))),
  );
  document.getElementById("results-count").textContent =
    localNumber(rows.length) + " عقار";
  document.getElementById("results").innerHTML =
    rows.map((p) => listingCard(p)).join("") ||
    empty("ماكو عقارات تطابق البحث. جرّب خيارات ثانية.");
}
function mapEmbed(lat, lon) {
  const box = [lon - 0.03, lat - 0.02, lon + 0.03, lat + 0.02].join(",");
  return `<iframe class="mapframe" loading="lazy" title="موقع تقريبي على OpenStreetMap" src="https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(box)}&layer=mapnik&marker=${lat}%2C${lon}"></iframe>`;
}
function property(id) {
  const p = allListings().find((p) => p.id === id);
  if (!p)
    return failedPropertyFetches.has(id)
      ? empty("تعذر العثور على العقار أو تحميله. أعد فتح الصفحة للمحاولة.")
      : '<p role="status">جارٍ تحميل تفاصيل العقار…</p>';
  return `<div class="detail-heading"><a class="icon-button" href="#${p.type === "rent" ? "rent" : "sale"}" aria-label="رجوع">${icon("arrow")}</a><h1>تفاصيل العقار</h1><div><button class="icon-button" data-favorite="${esc(p.id)}" aria-label="المفضلة">${icon("heart")}</button><button class="icon-button" data-share="${esc(p.id)}" aria-label="مشاركة">${icon("share")}</button></div></div><section class="property-gallery">${photo(p.photos[0], p.title, 'id="main-photo" class="gallery-main"')}<div class="thumbs">${p.photos.map((src) => `<button type="button" data-photo="${esc(safePhoto(src))}" aria-label="عرض صورة العقار">${photo(src, p.title)}</button>`).join("")}</div></section>${propertyStatusMarkup(p)}<div class="detail-summary"><div><h1>${esc(p.title)}</h1><p>${icon("pin", "gold")} ${esc(p.city)} • ${esc(p.district)}</p></div><span class="price-pill">${shortPrice(p.price, p.type)}</span></div><div class="facts"><div>${icon("area")}<b>${localNumber(p.area)} م²</b></div><div>${icon("bed")}<b>${localNumber(p.rooms)} غرف</b></div><div>${icon("bath")}<b>${localNumber(p.baths)} حمامات</b></div><div>${icon("layers")}<b>${p.floors === 2 ? "طابقان" : localNumber(p.floors) + " طوابق"}</b></div></div><section class="panel"><h3>${icon("home", "gold")} نبذة عن العقار</h3><p class="description">${esc(p.description)}</p></section><section class="panel location-panel"><div><h3>${icon("pin", "gold")} الموقع</h3><p>${esc(p.city)} • ${esc(p.district)}</p><a class="text-link" href="https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=16/${p.lat}/${p.lon}" target="_blank" rel="noopener">فتح الخريطة الخارجية</a></div>${mapBox("property-map", "mini-map")}</section>${p.demo ? '<p class="demo-footnote">عقار تجريبي • الموقع والأسعار للتوضيح</p>' : ""}<div class="detail-actions"><button data-contact="${esc(p.id)}">${icon("phone")} اتصال</button><button class="secondary" data-visit="${esc(p.id)}">${icon("calendar")} طلب معاينة</button>${p.cloudRevision && listingUser && canProposeEdit(p) ? `<a class="button secondary" href="#edit/${esc(p.id)}">طلب تعديل</a>` : ""}</div>${propertyAdminControls(p)}`;
}
function formField(name, label, value = "", type = "text", attrs = "") {
  return `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${attrs}></label>`;
}
function listingForm(id) {
  if (!listingUser) return listingLoginRequired();
  if (!platformReady())
    return empty("تأكيد الحساب وموافقة الأدمن مطلوبان للنشر.");
  const p = allListings().find((p) => p.id === id);
  if (id && !p) return empty("العقار غير موجود");
  if (p && !canProposeEdit(p))
    return empty("طلب التعديل متاح لصاحب الإعلان أو الأدمن");
  // Public-feed loading failures do not determine permission to create a listing.
  // Account readiness, edit ownership and server-side submission checks still apply.
  if (!listingCloud) {
    return empty("خدمة الإعلانات غير متاحة");
  }
  return `${head(p ? "تعديل إعلان عقار" : "أضف إعلان عقار")}<div class="wizard-steps"><span class="active" data-step-label="0"><b>1</b>المعلومات الأساسية</span><span data-step-label="1"><b>2</b>تفاصيل العقار</span><span data-step-label="2"><b>3</b>المعاينة والإرسال</span></div><form id="listing-form" class="panel listing-wizard" data-step="0" data-id="${p ? esc(p.id) : ""}" data-keep-photos="${esc(JSON.stringify(p?.photos || []))}"><fieldset data-step-panel="0"><div class="sale-rent-options"><label><input type="radio" name="type" value="sale" ${!p || p.type === "sale" ? "checked" : ""}><span>${icon("home")} بيع</span></label><label><input type="radio" name="type" value="rent" ${p?.type === "rent" ? "checked" : ""}><span>${icon("key")} إيجار</span></label></div><label class="upload-label">${icon("image", "gold")} صور العقار<input type="file" name="photos" accept="image/jpeg,image/png,image/webp" multiple><span class="upload-prompt">${icon("plus")} أضف صورة</span></label><div id="uploads" class="upload-preview">${p ? p.photos.map((src, i) => `<div class="upload-item">${photo(src, "الصورة الحالية")}<button type="button" data-remove-existing="${i}" aria-label="حذف الصورة">${icon("close")}</button></div>`).join("") : ""}</div><div class="form-grid">${formField("title", icon("edit", "gold") + " عنوان الإعلان", p?.title, "text", 'required maxlength="100"')}${formField("city", icon("pin", "gold") + " المحافظة", p?.city, "text", 'required maxlength="50" list="property-governorates"')}<datalist id="property-governorates">${provinceOptions()}</datalist>${formField("district", "الحي", p?.district, "text", 'required maxlength="80"')}${formField("price", icon("coins", "gold") + " السعر بالدينار", p?.price, "number", 'required min="1" max="999999999999"')}</div></fieldset><fieldset data-step-panel="1" class="hidden"><div class="form-grid">${formField("area", icon("area", "gold") + " المساحة بالمتر", p?.area, "number", 'required min="1" max="1000000"')}${formField("rooms", icon("bed", "gold") + " عدد الغرف", p?.rooms || 3, "number", 'required min="1" max="100"')}${formField("baths", icon("bath", "gold") + " عدد الحمامات", p?.baths || 2, "number", 'required min="1" max="50"')}${formField("floors", icon("layers", "gold") + " عدد الطوابق", p?.floors || 2, "number", 'required min="1" max="100"')}${formField("phone", "رقم الاتصال", p?.phone || state.settings.phone, "tel", 'pattern="[+0-9 ()-]{7,25}" placeholder="07xxxxxxxxx"')}${formField("lat", "خط العرض للموقع", p?.lat ?? 32.616, "number", 'required step="any" min="-85" max="85"')}${formField("lon", "خط الطول للموقع", p?.lon ?? 44.024, "number", 'required step="any" min="-180" max="180"')}<div class="full"><p class="muted">اضغط على الخريطة لتحديد موقع العقار</p>${mapBox("picker-map", "picker-map")}</div><label class="check full"><input type="checkbox" name="furnished" ${p?.furnished ? "checked" : ""}> العقار مفروش (للإيجار)</label><label class="full">تفاصيل العقار<textarea name="description" required maxlength="3000">${esc(p?.description)}</textarea></label></div></fieldset><fieldset data-step-panel="2" class="hidden"><h2>معاينة إعلانك</h2><div id="ad-review"></div><p class="note">ينعرض الإعلان أو التعديل بعد موافقة الأدمن.</p></fieldset><div class="wizard-actions"><button type="button" class="secondary hidden" id="wizard-back">السابق</button><button type="button" id="wizard-next">${icon("image")} التالي</button><button type="submit" class="hidden" id="wizard-publish">إرسال للمراجعة</button></div></form>`;
}
function projects() {
  return `${head("معرض أعمالنا")}<div class="tabs project-tabs" id="project-tabs">${["كل المشاريع", "بناء", "ترميم", "تشطيبات"].map((v, i) => `<button class="${i === 0 ? "selected" : ""}" data-category="${esc(v)}">${icon(["list", "brick", "tools", "layers"][i])}${v}</button>`).join("")}</div><div class="project-list" id="projects-grid">${
    currentProjects()
      .map((p) => projectCard(p))
      .join("") || empty("معرض الأعمال فارغ")
  }</div><a class="button wide" href="#quote">${icon("send")} اطلب عرض سعر لمشروعك</a>`;
}
function project(id) {
  const p = currentProjects().find((p) => p.id === id);
  if (!p) return empty("المشروع غير موجود");
  return `<div class="detail-heading"><a class="icon-button" href="#projects" aria-label="رجوع">${icon("arrow")}</a><h1>تفاصيل مشروع بناء</h1></div><div class="project-name">${icon("home", "gold")}<h2>${esc(p.title)} في ${esc(p.city.split(" • ")[0])}</h2>${icon("pin", "gold")}</div>${p.before ? `<div class="comparison"><div class="comparison-after">${photo(p.photos[0], "بعد التنفيذ")}<span>بعد التنفيذ</span></div><div class="comparison-before" id="comparison-before">${photo(p.before, "قبل التنفيذ")}<span>قبل التنفيذ</span></div><label class="comparison-control"><span class="sr-only">اسحب للمقارنة بين قبل وبعد</span><input type="range" id="comparison-range" min="0" max="100" value="50" aria-label="المقارنة بين قبل وبعد"></label><div class="comparison-handle" id="comparison-handle">‹ ›</div></div>` : photo(p.photos[0], p.title, 'class="project-cover"')}<div class="project-facts"><div>${icon("area")}<b>${localNumber(p.area)} م²</b></div><div>${icon("calendar")}<span>مدة التنفيذ<b>${localNumber(p.duration)} أشهر</b></span></div></div><div class="panel"><h2>${icon("layers", "gold")} مراحل العمل</h2><div class="timeline">${["الأساسات", "الهيكل", "التشطيبات"].map((label, i) => `<div><span>${icon(["brick", "crane", "paint"][i])}<i>${icon("check")}</i></span><b>${label}</b></div>`).join("")}</div></div><div class="panel project-gallery"><h2>${icon("image", "gold")} معرض المشروع</h2><div>${p.photos.map((src) => `<button class="gallery-open" data-enlarge="${esc(safePhoto(src))}" aria-label="تكبير صورة المشروع">${photo(src, p.title)}</button>`).join("")}</div></div><p class="project-description">${esc(p.description)}</p>${p.demo ? '<p class="demo-footnote">مشروع وصور قبل وبعد توضيحية</p>' : ""}<a class="button wide" href="#quote">${icon("edit")} اطلب عرض سعر لمشروعك</a>`;
}
function quote() {
  if (!platformReady()) return empty("سجّل بحساب مؤكد ومفعّل لإرسال طلب بناء.");
  return `<section class="quote-hero"><h1>${icon("crane", "gold")} اطلب خدمة بناء</h1></section><h2 class="section-title">اختر الخدمة</h2><form id="quote-form" class="quote-form"><div class="service-choices">${serviceNames.map((name, i) => `<label><input type="radio" name="service" value="${name}" ${i === 0 ? "checked" : ""}><span>${icon(serviceIcons[i])}<b>${name}</b><i>${icon("check")}</i></span></label>`).join("")}</div><div class="panel form-grid">${formField("city", icon("pin", "gold") + " موقع المشروع", "", "text", 'required placeholder="المحافظة - الحي" maxlength="150"')}${formField("area", icon("area", "gold") + " المساحة التقريبية", "", "number", 'required min="1" max="1000000" placeholder="م²"')}${formField("name", "الاسم", platformState.profile?.full_name || "", "text", 'required maxlength="80"')}${formField("phone", "رقم الموبايل", platformState.profile?.phone || "", "tel", 'required pattern="[+0-9 ()-]{7,25}" placeholder="07xxxxxxxxx"')}<label class="full">تفاصيل العمل المطلوب<textarea name="description" required maxlength="3000" placeholder="اكتب تفاصيل مشروعك"></textarea></label><label class="full upload-label">${icon("image", "gold")} أرفق المخطط أو الصور<input name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple><span class="upload-prompt">${icon("plus")} أضف صوراً أو مخططاً</span></label><div id="uploads" class="upload-preview full"></div><button type="button" class="secondary clear-upload" data-clear-upload>مسح الصور</button><p class="demo-footnote full">يرتبط الطلب بحسابك ويظهر على أجهزتك بعد موافقة الحساب.</p><button type="submit" class="full">${icon("send")} أرسل طلب تسعير</button></div></form>`;
}
function projectForm(id) {
  if (!listingAdmin || !platformReady())
    return empty("إدارة الأعمال للأدمن المفعّل فقط.");
  const p = currentProjects().find((i) => i.id === id);
  return `<div class="form-wrap">${head(p ? "تعديل المشروع" : "أضف عمل من أعمالك")}<form id="project-form" data-id="${p ? esc(p.id) : ""}" class="panel form-grid">${formField("title", "عنوان المشروع", p?.title, "text", 'required maxlength="100"')}<label>التصنيف<select name="category">${["بناء", "ترميم", "تشطيبات", "تصميم معماري"].map((v) => `<option ${p?.category === v ? "selected" : ""}>${v}</option>`).join("")}</select></label>${formField("city", "المحافظة والحي", p?.city, "text", 'required maxlength="100"')}${formField("area", "المساحة م²", p?.area, "number", 'required min="1" max="1000000"')}${formField("duration", "مدة التنفيذ بالأشهر", p?.duration || 1, "number", 'required min="0.5" step="0.5" max="120"')}<label class="full">شرح المشروع<textarea name="description" required maxlength="3000">${esc(p?.description)}</textarea></label><label class="full">صور العمل / بعد التنفيذ<input name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple ${p ? "" : "required"}><small>حتى ٨ صور. اتركه فارغاً للاحتفاظ بصور المشروع الحالي.</small><div class="upload-preview" id="uploads"></div></label><label class="full">صورة قبل التنفيذ (اختياري)<input type="file" name="before" accept="image/jpeg,image/png,image/webp"></label>${p?.before ? '<label class="check full"><input type="checkbox" name="removeBefore">حذف صورة قبل التنفيذ الحالية</label>' : ""}<button class="full">حفظ المشروع</button></form></div>`;
}
function requestCard(r) {
  const p = allListings().find((p) => p.id === r.listingId);
  const image = p?.photos[0] || "project-interior.jpg";
  const label = r.cloud
    ? {
        pending: "قيد المراجعة",
        confirmed: "تم التأكيد",
        cancelled: "ملغي",
        done: "مكتمل",
      }[r.status] || r.status
    : r.status === "cancelled"
      ? "ملغي"
      : r.demo
        ? r.kind === "visit"
          ? "تم تأكيد الموعد • نموذج"
          : "قيد المراجعة • نموذج"
        : "مسجل محلياً";
  return `<article class="request-card">${photo(image, r.title)}<div><h3>${esc(r.title)}</h3><p>${r.kind === "visit" ? icon("calendar") + " " + esc(r.date) + " • " + esc(r.time) : esc(r.city) + " • " + localNumber(r.area) + " م²"}</p><span class="${r.kind === "visit" ? "available" : "review-status"}">${icon(r.kind === "visit" ? "check" : "calendar")}${label}</span>${r.review_note ? `<p class="note">${esc(r.review_note)}</p>` : ""}<div class="actions"><button class="secondary" data-request="${esc(r.id)}">عرض تفاصيل الطلب</button>${(!r.cloud ? r.status !== "cancelled" : ["pending", "confirmed"].includes(r.status)) ? `<button class="secondary" data-whatsapp="${esc(r.id)}">مشاركة واتساب</button><button class="text-button" data-cancel="${esc(r.id)}">إلغاء</button>` : ""}</div></div></article>`;
}
function account() {
  return `<section class="account-hero"><span class="avatar">${icon("user")}</span><div><h1>حسابي ومتابعة الطلبات</h1><span>${esc(state.profile.name || "هلا بيك في عقارات")}</span></div></section><div class="account-shortcuts"><a href="#manage">${icon("image")} إعلاناتي</a><a href="#notifications">${icon("bell")} الإشعارات</a><a href="#favorites">${icon("heart")} المفضلة</a><a href="#requests/visit">${icon("calendar")} طلبات المعاينة</a><a href="#requests/quote">${icon("crane")} طلبات البناء</a></div><div class="section-title"><h2>طلباتي</h2></div><div class="requests-list">${state.requests.length ? state.requests.slice().reverse().map(requestCard).join("") : empty("ماكو طلبات مسجلة بعد")}</div><details class="profile-settings panel"><summary>${icon("user")} معلوماتي</summary><form id="profile-form" class="form-grid">${formField("name", "الاسم", platformState.profile?.full_name || "", "text", 'maxlength="80"')}${formField("phone", "الهاتف", platformState.profile?.phone || "", "tel", 'pattern="[+0-9 ()-]{7,25}"')}<button type="submit">حفظ معلوماتي</button></form></details><a class="button secondary wide" href="#settings">${icon("settings")} الإعدادات والنسخ الاحتياطي</a><p class="demo-footnote">المفضلة وطلبات المعاينة والبناء تُحفظ على هذا المتصفح. تابع نشر العقارات من إعلاناتي.</p>`;
}
function settings() {
  return `<div class="form-wrap">${head("الإعدادات والنسخ الاحتياطي")}<form class="panel form-grid" id="settings-form">${formField("phone", "رقم المكتب للاتصال وواتساب", state.settings.phone, "tel", 'pattern="[+0-9 ()-]{7,25}" placeholder="+9647xxxxxxxxx"')}<label class="full">نبذة عن خدماتك<textarea name="about" maxlength="1000">${esc(state.settings.about)}</textarea></label><button>حفظ الإعدادات</button></form><div class="panel"><h2>نسخة بياناتك</h2><p>صدّر نسخة دورياً حتى تحتفظ بالإعلانات والصور والطلبات. استيراد نسخة يستبدل محتوى هذا الجهاز بعد التأكيد.</p><button id="export-data">تنزيل نسخة احتياطية</button><label style="margin-top:20px">استيراد ملف JSON<input type="file" id="import-data" accept="application/json,.json"></label></div><div class="panel"><h3>بيانات العرض التجريبية</h3><p>احذف الإعلانات والمشاريع النموذجية عندما تضيف محتواك.</p><button id="remove-demo" class="danger">حذف البيانات التجريبية</button></div><p class="note">النسخ الاحتياطي يخص بيانات هذا الجهاز. الإعلانات المنشورة عبر الحساب تُدار من إعلاناتي.</p></div>`;
}
function mapPage() {
  const cities = allListings().map((p) => p.city);
  return `${head("البحث على الخريطة")}<div class="map-filters"><label class="location-select">${icon("pin", "gold")}<select id="map-city" aria-label="المحافظة"><option value="">كل المحافظات</option>${provinceOptions(mapFilters.city, cities)}</select></label><button class="${mapFilters.type === "sale" ? "selected" : ""}" data-map-type="sale">${icon("coins")} للبيع</button><button class="${mapFilters.type === "rent" ? "selected" : ""}" data-map-type="rent">${icon("key")} للإيجار</button><button class="${!mapFilters.type ? "selected" : ""}" data-map-type="">الكل</button></div><div class="search-map-shell">${mapBox("search-map")}<button id="locate-me" class="icon-button locate" aria-label="موقعي الحالي">${icon("target")}</button><a class="button map-list-button" href="#${mapFilters.type === "rent" ? "rent" : "sale"}">${icon("list")} عرض القائمة</a></div><div id="selected-property" class="selected-property"></div><p class="demo-footnote">مواقع العقارات التجريبية تقريبية • خرائط الشوارع تحتاج الإنترنت</p>`;
}
function updateMap() {
  const p = allListings().find((p) => p.id === $("#map-select").value);
  $("#map-display").innerHTML = p
    ? mapEmbed(p.lat, p.lon)
    : empty("أضف عقاراً لعرض موقعه");
  $("#map-card").innerHTML = p ? listingCard(p) : "";
}
function render() {
  disposeMaps();
  const [path, id] = location.hash.slice(1).split("?")[0].split("/");
  const route = path || (listingUser ? "home" : "listing-login");
  const routes = {
    home,
    sale: () => listings("sale"),
    rent: () => listings("rent"),
    property: () => property(id),
    add: () => listingForm(),
    edit: () => listingForm(id),
    projects,
    project: () => project(id),
    pros: () => dirSectionPage(id),
    pro: () => dirProPage(id),
    "pro-join": () => dirJoinPage(id),
    complexes: complexesPage,
    complex: () => complexPageById(id),
    quote,
    account: platformAccountPage,
    admin: platformAdminPage,
    "saved-searches": savedSearchesPage,
    settings,
    map: nearbyMapPage,
    nearby: nearbyListPage,
    notifications: notificationsPage,
    favorites: () =>
      `${head("العقارات المفضلة")}<div class="property-list">${
        allListings()
          .filter((p) => currentFavorites().includes(p.id))
          .map((p) => listingCard(p))
          .join("") || empty("اضغط القلب على العقار حتى ينضاف هنا")
      }</div>`,
    "listing-login": listingLogin,
    signup: authSignupView,
    "forgot-password": authForgotView,
    "verify-code": authVerifyView,
    "reset-password": authResetView,
    "account-pending": authPendingView,
    manage: platformManagePage,
    "add-project": () => projectForm(),
    "edit-project": () => projectForm(id),
    requests: () =>
      `${head(id === "visit" ? "طلبات المعاينة" : "طلبات البناء")}<div class="requests-list">${
        currentRequests()
          .filter((r) => r.kind === id)
          .map(requestCard)
          .join("") || empty("ماكو طلبات")
      }</div>`,
  };
  document.getElementById("app").innerHTML = (
    routes[route] || (() => empty("الصفحة غير موجودة"))
  )();
  document.body.dataset.page = route;
  if (listingCloudError && ["home", "sale", "rent", "map"].includes(route)) {
    const notice = document.createElement("p");
    notice.className = "note";
    notice.textContent = listingCloudError;
    $("#app").prepend(notice);
  }
  const active = [
    "sale",
    "rent",
    "property",
    "map",
    "nearby",
    "add",
    "edit",
  ].includes(route)
    ? "sale"
    : ["projects", "project", "quote", "add-project", "edit-project", "pros", "pro", "pro-join", "complexes", "complex"].includes(
          route,
        )
      ? "projects"
      : [
            "account",
            "settings",
            "favorites",
            "manage",
            "requests",
            "listing-login",
            "notifications",
            "admin",
            "saved-searches",
          ].includes(route)
        ? "account"
        : "home";
  document
    .querySelectorAll(".bottom a")
    .forEach((a) => a.classList.toggle("active", a.hash === "#" + active));
  document.querySelectorAll(".top-nav a").forEach((a) => {
    const on = (a.dataset.routes || "").split(" ").includes(route);
    a.classList.toggle("active", on);
    if (on) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  closeMenu();
  if (route === "sale" || route === "rent") {
    filterListings(route);
    const form = document.getElementById("filters");
    form.oninput = () => filterListings(route);
    form.onchange = () => filterListings(route);
    form.onsubmit = (e) => e.preventDefault();
  }
  if (route === "signup") mountSignupMap();
  if (route === "admin") void loadAdminPanel();
  if (route === "map") mountNearbyMap();
  if (route === "notifications") void refreshNotifications();
  updateNotificationBadge();
  if (route === "property") {
    const p = allListings().find((p) => p.id === id);
    if (p) mountPropertyMap(p);
    else if (listingCloud) void ensureCloudProperty(id);
  }
  if (route === "add" || route === "edit") mountWizard();
  if (route === "pro-join") mountDirPicker();
  window.scrollTo(0, 0);
}
async function images(files, max = 8) {
  if (files.length > max) throw new Error(`الحد الأقصى ${max} صور`);
  const result = [];
  for (const file of files) {
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 10 * 1024 * 1024
    )
      throw new Error("استخدم صور JPG أو PNG أو WebP أصغر من ١٠ ميغابايت");
    const url = URL.createObjectURL(file);
    try {
      const image = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("تعذر قراءة الصورة"));
        img.src = url;
      });
      const ratio = Math.min(1, 1400 / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(image.width * ratio);
      canvas.height = Math.round(image.height * ratio);
      canvas
        .getContext("2d")
        .drawImage(image, 0, 0, canvas.width, canvas.height);
      result.push(canvas.toDataURL("image/jpeg", 0.82));
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  return result;
}
function confirmAction(text, action) {
  modal(
    `<h2>تأكيد العملية</h2><p>${esc(text)}</p><button id="confirm-action" class="danger">تأكيد</button>`,
  );
  $("#confirm-action").onclick = async () => {
    try {
      await action();
      $("#dialog").close();
      render();
      toast("تم الحفظ");
    } catch (error) {
      toast(error.message);
    }
  };
}
function visitDialog(id) {
  const p = allListings().find((p) => p.id === id);
  const date = new Date().toLocaleDateString("en-CA");
  modal(
    `<h2>طلب معاينة</h2><p>${esc(p.title)}</p><form id="visit-form" data-id="${esc(id)}" class="form-grid">${formField("name", "الاسم", platformState.profile?.full_name || "", "text", 'required maxlength="80"')}${formField("phone", "الهاتف", platformState.profile?.phone || "", "tel", 'required pattern="[+0-9 ()-]{7,25}"')}${formField("date", "اليوم المقترح", "", "date", `required min="${date}"`)}${formField("time", "الوقت المقترح", "", "time", "required")}<p class="note full">يرتبط الموعد بحسابك ويصل للأدمن لتأكيده.</p><button class="full">حفظ طلب المعاينة</button></form>`,
  );
}
function requestText(r) {
  return [
    r.title,
    `الاسم ${r.name}`,
    `الهاتف ${r.phone}`,
    r.kind === "visit"
      ? `الموعد المقترح ${r.date} ${r.time}`
      : `الموقع ${r.city} • المساحة ${r.area} م²`,
    r.description || "",
    "طلب عبر عقارات",
  ]
    .filter(Boolean)
    .join("\n");
}
function download(name, value) {
  const url = URL.createObjectURL(
    new Blob([value], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function validBackup(s) {
  const str = (v, max) => typeof v === "string" && v.length <= max;
  const num = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;
  const photos = (v, max = 8) =>
    Array.isArray(v) &&
    v.length > 0 &&
    v.length <= max &&
    v.every((p) => str(p, 6000000) && safePhoto(p) === p);
  const contact = (v) => str(v, 25) && (!v || /^[+0-9 ()-]{7,25}$/.test(v));
  if (
    !s ||
    s.version !== 1 ||
    !s.profile ||
    !s.settings ||
    !str(s.profile.name, 80) ||
    !contact(s.profile.phone) ||
    !contact(s.settings.phone) ||
    !str(s.settings.about, 1000)
  )
    return false;
  if (
    !["listings", "projects", "favorites", "requests"].every(
      (k) => Array.isArray(s[k]) && s[k].length <= 2000,
    )
  )
    return false;
  const ids = new Set();
  for (const p of [...s.listings, ...s.projects, ...s.requests]) {
    if (!str(p.id, 100) || !/^[a-zA-Z0-9-]+$/.test(p.id) || ids.has(p.id))
      return false;
    ids.add(p.id);
  }
  if (
    !s.listings.every(
      (p) =>
        str(p.title, 100) &&
        ["sale", "rent"].includes(p.type) &&
        str(p.city, 100) &&
        str(p.district, 100) &&
        num(p.price, 1, 999999999999) &&
        num(p.area, 1, 1000000) &&
        num(p.rooms, 1, 100) &&
        num(p.baths, 1, 50) &&
        num(p.floors, 1, 100) &&
        num(p.lat, -85, 85) &&
        num(p.lon, -180, 180) &&
        contact(p.phone) &&
        str(p.description, 3000) &&
        typeof p.furnished === "boolean" &&
        photos(p.photos),
    )
  )
    return false;
  if (
    !s.projects.every(
      (p) =>
        str(p.title, 100) &&
        ["بناء", "ترميم", "تشطيبات", "تصميم معماري"].includes(p.category) &&
        str(p.city, 100) &&
        num(p.area, 1, 1000000) &&
        num(p.duration, 0.5, 120) &&
        str(p.description, 3000) &&
        photos(p.photos) &&
        str(p.before, 6000000) &&
        (!p.before || safePhoto(p.before) === p.before),
    )
  )
    return false;
  return (
    s.favorites.every((v) => typeof v === "string") &&
    s.requests.every(
      (r) =>
        ["visit", "quote"].includes(r.kind) &&
        ["local", "cancelled"].includes(r.status) &&
        str(r.title, 200) &&
        str(r.name, 80) &&
        contact(r.phone) &&
        Array.isArray(r.photos) &&
        r.photos.length <= 5 &&
        r.photos.every((p) => str(p, 6000000) && safePhoto(p) === p) &&
        (r.kind === "visit"
          ? str(r.date, 10) &&
            /^\d{4}-\d{2}-\d{2}$/.test(r.date) &&
            str(r.time, 5) &&
            /^\d{2}:\d{2}$/.test(r.time)
          : str(r.city, 150) &&
            num(r.area, 1, 1000000) &&
            str(r.description, 3000)),
    )
  );
}
document.addEventListener("click", async (event) => {
  const b = event.target.closest("button,a");
  if (!b) return;
  try {
    if (b.dataset.favorite) {
      await toggleFavorite(b.dataset.favorite);
      const pos = window.scrollY;
      render();
      window.scrollTo(0, pos);
      toast("تم تحديث المفضلة");
    }
    if (b.dataset.photo) $("#main-photo").src = b.dataset.photo;
    if (b.dataset.visit) {
      if (!platformReady())
        throw new Error("سجل بحساب مؤكد ومفعّل لطلب المعاينة.");
      visitDialog(b.dataset.visit);
    }
    if (b.dataset.contact) {
      const p = allListings().find((i) => i.id === b.dataset.contact);
      const phone = p.phone || state.settings.phone;
      if (!phone) toast("لم يُضف رقم اتصال لهذا العقار بعد");
      else location.href = "tel:" + phone.replace(/[^+0-9]/g, "");
    }
    if (b.dataset.share) {
      const url = location.href;
      try {
        if (navigator.share)
          await navigator.share({ title: "عقار من عقارات", url });
        else {
          await navigator.clipboard.writeText(url);
          toast("تم نسخ الرابط");
        }
      } catch (e) {
        if (e.name !== "AbortError")
          modal(
            `<h3>رابط العقار</h3><p>انسخ رابط الإعلان للمشاركة.</p><input readonly value="${esc(url)}">`,
          );
      }
    }
    if (b.dataset.category) {
      document
        .querySelectorAll("[data-category]")
        .forEach((t) => t.classList.toggle("selected", t === b));
      $("#projects-grid").innerHTML =
        currentProjects()
          .filter(
            (p) =>
              b.dataset.category === "كل المشاريع" ||
              p.category === b.dataset.category,
          )
          .map((p) => projectCard(p))
          .join("") || empty("ماكو مشاريع بهذا التصنيف");
    }
    if (b.dataset.deleteListing)
      confirmAction("حذف العقار من هذا الجهاز؟", () =>
        change((s) => {
          s.listings = s.listings.filter(
            (i) => i.id !== b.dataset.deleteListing,
          );
          s.favorites = s.favorites.filter(
            (i) => i !== b.dataset.deleteListing,
          );
        }),
      );
    if (b.dataset.deleteProject)
      confirmAction("حذف المشروع من المعرض المنشور؟", async () => {
        await platformCall("admin_project_delete", {
          id: b.dataset.deleteProject,
        });
        await loadCloudProjects();
      });
    if (b.dataset.deleteLocalProject)
      confirmAction("حذف نسخة المشروع من هذا الجهاز؟", () =>
        change((s) => {
          s.projects = s.projects.filter(
            (p) => p.id !== b.dataset.deleteLocalProject,
          );
        }),
      );
    if (b.dataset.cancel)
      confirmAction("إلغاء هذا الطلب؟", () =>
        cancelServiceRequest(b.dataset.cancel),
      );
    if (b.dataset.request) {
      const r = currentRequests().find((r) => r.id === b.dataset.request);
      modal(
        `<h2>تفاصيل الطلب</h2><p style="white-space:pre-line">${esc(requestText(r))}</p><div class="upload-preview">${r.photos.map((src) => photo(src, "مرفق الطلب")).join("")}</div>`,
      );
    }
    if (b.dataset.whatsapp) {
      const r = currentRequests().find((r) => r.id === b.dataset.whatsapp);
      const p = allListings().find((p) => p.id === r.listingId);
      let phone = (p?.phone || state.settings.phone).replace(/\D/g, "");
      if (phone.startsWith("0")) phone = "964" + phone.slice(1);
      window.open(
        `https://wa.me/${phone}?text=${encodeURIComponent(requestText(r) + "\nالصور المرفقة تحتاج إرسالها بشكل منفصل.")}`,
        "_blank",
        "noopener",
      );
    }
    if (b.id === "export-data")
      download(
        "dar-wa-emar-backup-" + new Date().toISOString().slice(0, 10) + ".json",
        JSON.stringify(state),
      );
    if (b.id === "remove-demo")
      confirmAction(
        "حذف العقارات والمشاريع التوضيحية؟ سيتم الاحتفاظ بالمحتوى الذي أضفته.",
        () =>
          change((s) => {
            s.listings = s.listings.filter((p) => !p.demo);
            s.projects = s.projects.filter((p) => !p.demo);
            s.requests = s.requests.filter((r) => !r.demo);
            s.favorites = s.favorites.filter((id) =>
              s.listings.some((p) => p.id === id),
            );
          }),
      );
  } catch (error) {
    toast("تعذر تنفيذ العملية. " + error.message);
  }
});
document.addEventListener("submit", async (event) => {
  const form = event.target;
  if (form.id === "hero-search") {
    event.preventDefault();
    location.hash = "sale?q=" + encodeURIComponent(form.q.value.trim());
    return;
  }
  if (
    ![
      "listing-form",
      "project-form",
      "quote-form",
      "visit-form",
      "profile-form",
      "settings-form",
    ].includes(form.id)
  )
    return;
  event.preventDefault();
  const submit = form.querySelector('button[type="submit"],button:not([type])');
  if (submit?.disabled) return;
  submit.disabled = true;
  const f = new FormData(form);
  const get = (k) => String(f.get(k) || "").trim();
  try {
    if (form.id === "listing-form") {
      const existing = allListings().find((p) => p.id === form.dataset.id);
      const uploaded = await images([...form.elements.photos.files]);
      const p = {
        id: existing?.id || uid(),
        title: get("title"),
        type: get("type"),
        city: get("city"),
        district: get("district"),
        price: Number(get("price")),
        area: Number(get("area")),
        rooms: Number(get("rooms")),
        baths: Number(get("baths")),
        floors: Number(get("floors")),
        lat: Number(get("lat")),
        lon: Number(get("lon")),
        phone: get("phone"),
        furnished: f.has("furnished"),
        description: get("description"),
        photos: uploaded.length
          ? uploaded
          : JSON.parse(form.dataset.keepPhotos || "null") ||
            existing?.photos ||
            [],
        demo: false,
      };
      if (!p.photos.length) throw new Error("أضف صورة واحدة على الأقل");
      if (form.dataset.id && !existing) throw new Error("العقار غير موجود");
      await submitListingForReview(existing, p);
      location.hash = "manage";
      toast("تم إرسال الطلب. الحالة الآن بانتظار موافقة الأدمن.");
      return;
    }
    if (form.id === "project-form") {
      const existing = currentProjects().find((p) => p.id === form.dataset.id);
      const uploaded = await images([...form.elements.photos.files]);
      const before = await images([...form.elements.before.files], 1);
      const p = {
        id: existing?.id || uid(),
        title: get("title"),
        category: get("category"),
        city: get("city"),
        area: Number(get("area")),
        duration: Number(get("duration")),
        description: get("description"),
        photos: uploaded.length ? uploaded : existing?.photos || [],
        before: f.has("removeBefore")
          ? ""
          : before[0] || existing?.before || "",
        demo: false,
      };
      if (!p.photos.length) throw new Error("أضف صورة واحدة على الأقل");
      await saveCloudProject(p);
      location.hash = "projects";
    }
    if (form.id === "quote-form" || form.id === "visit-form") {
      const visit = form.id === "visit-form";
      if (visit && get("date") < new Date().toLocaleDateString("en-CA"))
        throw new Error("اختر تاريخ اليوم أو يوماً لاحقاً");
      const r = {
        id: uid(),
        kind: visit ? "visit" : "quote",
        title: visit
          ? "معاينة " +
            allListings().find((p) => p.id === form.dataset.id).title
          : "طلب " + get("service"),
        listingId: visit ? form.dataset.id : "",
        name: get("name"),
        phone: get("phone"),
        city: get("city"),
        area: Number(get("area")),
        description: get("description"),
        date: get("date"),
        time: get("time"),
        photos: visit ? [] : await images([...form.elements.photos.files], 5),
        status: "pending",
        createdAt: new Date().toISOString(),
      };
      await saveServiceRequest(r);
      if ($("#dialog").open) $("#dialog").close();
      location.hash = "account";
    }
    if (form.id === "profile-form") {
      if (listingUser) throw new Error("بيانات الحساب تُدار من لوحة الأدمن.");
      await change((s) => {
        s.profile = { name: get("name"), phone: get("phone") };
      });
    }
    if (form.id === "settings-form") {
      await change((s) => {
        s.settings = { phone: get("phone"), about: get("about") };
      });
    }
    toast(
      ["project-form", "quote-form", "visit-form"].includes(form.id)
        ? "تم الحفظ ومزامنة الحساب"
        : "تم الحفظ على هذا الجهاز",
    );
  } catch (error) {
    toast("تعذر الحفظ. " + error.message);
  } finally {
    if (submit.isConnected) submit.disabled = false;
  }
});
document.addEventListener("change", async (event) => {
  const input = event.target;
  if (input.id === "map-select") updateMap();
  if (input.type === "file" && input.name === "photos") {
    const container = $("#uploads");
    container.textContent = "جارٍ تجهيز الصور…";
    try {
      const max = input.closest("form").id === "quote-form" ? 5 : 8;
      const previews = await images([...input.files], max);
      previewUploads(input, previews);
    } catch (e) {
      input.value = "";
      container.textContent = "";
      toast(e.message);
    }
  }
  if (input.id === "import-data") {
    const file = input.files[0];
    if (!file) return;
    try {
      if (file.size > 100 * 1024 * 1024)
        throw new Error("حجم الملف يتجاوز ١٠٠ ميغابايت");
      const value = JSON.parse(await file.text());
      if (!validBackup(value))
        throw new Error("ملف غير صالح أو إصدار غير مدعوم");
      confirmAction(
        "استبدال جميع بيانات هذا المتصفح بمحتوى النسخة المستوردة؟",
        async () => {
          await writeState(value);
          state = value;
        },
      );
    } catch (e) {
      toast(e.message);
    }
    input.value = "";
  }
});
window.addEventListener("hashchange", () => {
  if (state) render();
});
async function start() {
  try {
    db = await openDB();
    state = await readState();
    if (!state) {
      state = defaults();
      await writeState(state);
    }
    await migrateReferenceDemo();
    render();
    void startListingCloud();
    startNotifications();
    startPlatformSync();
    if ("serviceWorker" in navigator && location.protocol !== "file:")
      navigator.serviceWorker.register("./sw.js").catch(() => {});
  } catch (e) {
    $("#app").innerHTML =
      '<div class="panel"><h1>تعذر فتح تخزين المتصفح</h1><p>افتح الموقع بمتصفح عادي واسمح بتخزين بيانات المواقع. عند التشغيل محلياً استخدم خادماً محلياً أو ارفع الملفات على GitHub Pages.</p></div>';
  }
}
