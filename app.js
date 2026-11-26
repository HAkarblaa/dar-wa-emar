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
  profile: { name: "", phone: "" },
  settings: {
    phone: "",
    about: "البناء والترميم والتشطيبات، من التخطيط إلى تسليم المشروع.",
  },
  favorites: [],
  requests: [],
  listings: [
    {
      id: "demo-1",
      title: "بيت حديث في حي الحسين",
      type: "sale",
      city: "كربلاء",
      district: "حي الحسين",
      price: 245000000,
      area: 200,
      rooms: 4,
      baths: 3,
      floors: 2,
      furnished: false,
      lat: 32.616,
      lon: 44.024,
      phone: "",
      description:
        "نموذج توضيحي لبيت عائلي بطابقين، صالة استقبال ومطبخ وحديقة صغيرة. استبدل هذه البيانات بعقاراتك الحقيقية.",
      photos: ["assets/house.jpg", "assets/interior.jpg", "assets/villa.jpg"],
      demo: true,
    },
    {
      id: "demo-2",
      title: "دار عائلية في المنصور",
      type: "sale",
      city: "بغداد",
      district: "المنصور",
      price: 450000000,
      area: 300,
      rooms: 5,
      baths: 3,
      floors: 2,
      furnished: false,
      lat: 33.318,
      lon: 44.345,
      phone: "",
      description: "نموذج عقار للبيع، يمكن استبداله من إدارة المحتوى.",
      photos: ["assets/villa.jpg", "assets/interior.jpg"],
      demo: true,
    },
    {
      id: "demo-3",
      title: "بيت مفروش في حي النقيب",
      type: "rent",
      city: "كربلاء",
      district: "حي النقيب",
      price: 750000,
      area: 180,
      rooms: 3,
      baths: 2,
      floors: 1,
      furnished: true,
      lat: 32.6,
      lon: 44.04,
      phone: "",
      description: "نموذج لبيت مفروش للإيجار الشهري. الصور والأسعار للتوضيح.",
      photos: ["assets/interior.jpg", "assets/house.jpg"],
      demo: true,
    },
    {
      id: "demo-4",
      title: "دار للإيجار في حي الحر",
      type: "rent",
      city: "كربلاء",
      district: "حي الحر",
      price: 600000,
      area: 200,
      rooms: 4,
      baths: 2,
      floors: 2,
      furnished: false,
      lat: 32.63,
      lon: 43.99,
      phone: "",
      description: "نموذج دار غير مفروشة للإيجار الشهري.",
      photos: ["assets/house.jpg", "assets/interior.jpg"],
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
        "مثال لعرض مشروع بناء دار من الأساسات إلى التسليم. أضف هنا تفاصيل أعمالك الحقيقية والمواد المستخدمة.",
      photos: ["assets/house.jpg", "assets/interior.jpg"],
      before: "assets/building.jpg",
      demo: true,
    },
    {
      id: "project-2",
      title: "تشطيبات داخلية حديثة",
      category: "تشطيبات",
      city: "بغداد",
      area: 200,
      duration: 3,
      description: "مثال لعرض أعمال التشطيبات والديكور الداخلي.",
      photos: ["assets/interior.jpg", "assets/villa.jpg"],
      before: "",
      demo: true,
    },
    {
      id: "project-3",
      title: "تجديد واجهة دار عائلية",
      category: "ترميم",
      city: "كربلاء",
      area: 180,
      duration: 2,
      description: "مثال لمشروع ترميم وتأهيل واجهة سكنية.",
      photos: ["assets/villa.jpg", "assets/house.jpg"],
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
  return /^assets\/[\w.-]+$/.test(source) ||
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(source)
    ? source
    : "assets/house.jpg";
}
function photo(source, alt, extra = "") {
  return `<img src="${esc(safePhoto(source))}" alt="${esc(alt)}" loading="lazy" ${extra}>`;
}
function listingCard(item, tools = false) {
  return `<article class="card"><div class="card-image"><a href="#property/${esc(item.id)}">${photo(item.photos[0], item.title)}</a><span class="badge">${item.type === "rent" ? "للإيجار" : "للبيع"}${item.demo ? " • نموذج" : ""}</span><button class="heart ${state.favorites.includes(item.id) ? "saved" : ""}" data-favorite="${esc(item.id)}" aria-label="تبديل المفضلة" aria-pressed="${state.favorites.includes(item.id)}">${state.favorites.includes(item.id) ? "♥" : "♡"}</button></div><div class="card-content"><h3><a href="#property/${esc(item.id)}">${esc(item.title)}</a></h3><div class="muted">${esc(item.city)} • ${esc(item.district)}</div><div class="price">${money(item.price)}${item.type === "rent" ? "<small> / شهر</small>" : ""}</div><div class="specs"><span>${item.area} م²</span><span>${item.rooms} غرف</span><span>${item.baths} حمامات</span></div><a class="button secondary" href="#property/${esc(item.id)}">عرض التفاصيل</a></div>${tools ? `<div class="item-tools"><a class="button secondary" href="#edit/${esc(item.id)}">تعديل</a><button class="danger" data-delete-listing="${esc(item.id)}">حذف</button></div>` : ""}</article>`;
}
function projectCard(item, tools = false) {
  return `<article class="card"><a href="#project/${esc(item.id)}"><div class="card-image">${photo(item.photos[0], item.title)}<span class="badge">${esc(item.category)}${item.demo ? " • نموذج" : ""}</span></div><div class="card-content"><h3>${esc(item.title)}</h3><div class="muted">${esc(item.city)} • ${item.area} م²</div><span class="button secondary">تفاصيل المشروع</span></div></a>${tools ? `<div class="item-tools"><a href="#edit-project/${esc(item.id)}" class="button secondary">تعديل</a><button class="danger" data-delete-project="${esc(item.id)}">حذف</button></div>` : ""}</article>`;
}
const empty = (text) => `<div class="empty">${esc(text)}</div>`;
function head(title, sub = "") {
  return `<div class="section-head"><div><span class="eyebrow">دار وعمار</span><h1>${title}</h1>${sub ? `<p class="muted">${sub}</p>` : ""}</div></div>`;
}
function home() {
  return `<section class="hero"><div class="hero-content"><span class="eyebrow">عقارات • بناء • تشطيبات</span><h1>بيت جديد لبداية جديدة.<br>ومشروع نبنيه وياك.</h1><p>تصفح البيوت للبيع والإيجار، وشاهد أعمال البناء والترميم والتشطيبات.</p><form id="hero-search" class="searchbar"><input name="q" aria-label="ابحث عن عقار" placeholder="ابحث باسم المنطقة أو العقار"><button>ابحث عن بيتك</button></form></div></section><div class="quick"><a href="#sale"><b>⌂</b>شراء بيت</a><a href="#rent"><b>⚿</b>إيجار بيت</a><a href="#add"><b>＋</b>أضف إعلان</a><a href="#projects"><b>▤</b>أعمالنا</a></div><div class="section-head"><h2>عقارات مختارة</h2><a href="#sale">كل العقارات</a></div><div class="grid">${
    state.listings
      .slice(0, 3)
      .map((i) => listingCard(i))
      .join("") || empty("أضف أول عقار لعرضه هنا")
  }</div><section class="banner"><div><span class="eyebrow">نبني طموحك</span><h2>عندك مشروع بناء أو ترميم؟</h2><p>حدد خدمتك وأرفق صورك أو مخططك، وسجل طلب تسعير.</p></div><a class="button" href="#quote">اطلب خدمة بناء</a></section><div class="section-head"><h2>من معرض أعمالنا</h2><a href="#projects">شاهد المشاريع</a></div><div class="grid">${
    state.projects
      .slice(0, 3)
      .map((i) => projectCard(i))
      .join("") || empty("أضف أعمالك من إدارة المحتوى")
  }</div>`;
}
function listings(type) {
  return `${head(type === "rent" ? "بيوت للإيجار" : "بيوت للبيع", "اختر الموقع والمواصفات المناسبة إلك")}<div class="actions"><a class="button secondary" href="#map">عرض الخريطة</a><a class="button secondary" href="#${type === "rent" ? "sale" : "rent"}">${type === "rent" ? "البيوت للبيع" : "البيوت للإيجار"}</a></div><form id="filters" class="filters"><label>بحث<input name="q" placeholder="اسم العقار أو الحي" value="${esc(new URLSearchParams(location.hash.split("?")[1] || "").get("q") || "")}"></label><label>المحافظة<select name="city"><option value="">الكل</option>${[...new Set(state.listings.map((i) => i.city))].map((v) => `<option>${esc(v)}</option>`).join("")}</select></label><label>أعلى سعر<input name="price" type="number" min="0" placeholder="بالدينار"></label><label>أقل مساحة<input name="area" type="number" min="0" placeholder="م²"></label><label>${type === "rent" ? "التأثيث" : "عدد الغرف"}<select name="extra"><option value="">الكل</option>${type === "rent" ? '<option value="yes">مفروش</option><option value="no">غير مفروش</option>' : '<option value="3">٣ فأكثر</option><option value="4">٤ فأكثر</option><option value="5">٥ فأكثر</option>'}</select></label></form><p class="total" id="results-count"></p><div class="grid" id="results"></div>`;
}
function filterListings(type) {
  const f = Object.fromEntries(new FormData($("#filters")));
  const rows = state.listings.filter(
    (i) =>
      i.type === type &&
      (!f.q || `${i.title} ${i.city} ${i.district}`.includes(f.q.trim())) &&
      (!f.city || i.city === f.city) &&
      (!f.price || i.price <= Number(f.price)) &&
      (!f.area || i.area >= Number(f.area)) &&
      (!f.extra ||
        (type === "rent"
          ? i.furnished === (f.extra === "yes")
          : i.rooms >= Number(f.extra))),
  );
  $("#results-count").textContent = `عدد النتائج ${rows.length}`;
  $("#results").innerHTML =
    rows.map((i) => listingCard(i)).join("") ||
    empty("ماكو عقارات تطابق البحث. جرّب تغيير الخيارات.");
}
function mapEmbed(lat, lon) {
  const box = [lon - 0.03, lat - 0.02, lon + 0.03, lat + 0.02].join(",");
  return `<iframe class="mapframe" loading="lazy" title="موقع تقريبي على OpenStreetMap" src="https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(box)}&layer=mapnik&marker=${lat}%2C${lon}"></iframe>`;
}
function property(id) {
  const p = state.listings.find((i) => i.id === id);
  if (!p) return empty("العقار غير موجود");
  return `${head("تفاصيل العقار")}<div class="two"><section>${photo(p.photos[0], p.title, 'class="gallery-main" id="main-photo"')}<div class="thumbs">${p.photos.map((src) => `<button data-photo="${esc(safePhoto(src))}" aria-label="عرض صورة العقار">${photo(src, p.title)}</button>`).join("")}</div><div class="panel"><span class="badge">${p.type === "rent" ? "للإيجار" : "للبيع"}</span><h1>${esc(p.title)}</h1><p class="muted">${esc(p.city)} • ${esc(p.district)}</p><div class="facts"><div><b>${p.area}</b>م²</div><div><b>${p.rooms}</b>غرف</div><div><b>${p.baths}</b>حمامات</div><div><b>${p.floors}</b>طوابق</div></div><h3>عن العقار</h3><p style="white-space:pre-line">${esc(p.description)}</p>${p.type === "rent" ? `<p>${p.furnished ? "مفروش" : "غير مفروش"} • الإيجار شهري</p>` : ""}${p.demo ? '<p class="note">عقار توضيحي، الصور والأسعار أمثلة.</p>' : ""}</div></section><aside><div class="panel"><p class="price">${money(p.price)}${p.type === "rent" ? " / شهر" : ""}</p><div class="actions"><button data-visit="${esc(p.id)}">طلب معاينة</button><button class="secondary" data-contact="${esc(p.id)}">اتصال</button><button class="secondary" data-share="${esc(p.id)}">مشاركة</button></div><button class="secondary" data-favorite="${esc(p.id)}">${state.favorites.includes(p.id) ? "إزالة من المفضلة" : "أضف للمفضلة"}</button></div><div class="panel"><h3>الموقع التقريبي</h3>${mapEmbed(p.lat, p.lon)}<a class="file-link" href="https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=16/${p.lat}/${p.lon}" target="_blank" rel="noopener">فتح الخريطة</a></div></aside></div>`;
}
function formField(name, label, value = "", type = "text", attrs = "") {
  return `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${attrs}></label>`;
}
function listingForm(id) {
  const p = state.listings.find((i) => i.id === id);
  return `<div class="form-wrap">${head(p ? "تعديل العقار" : "أضف إعلان عقار")}<p class="note">الإعلان يُحفظ على هذا المتصفح. أضف معلومات وصور العقار الحقيقية.</p><form class="panel form-grid" id="listing-form" data-id="${p ? esc(p.id) : ""}"><label>نوع الإعلان<select name="type"><option value="sale" ${p?.type === "sale" ? "selected" : ""}>بيع</option><option value="rent" ${p?.type === "rent" ? "selected" : ""}>إيجار شهري</option></select></label>${formField("title", "عنوان الإعلان", p?.title, "text", 'required maxlength="100"')}${formField("city", "المحافظة", p?.city || "كربلاء", "text", 'required maxlength="50"')}${formField("district", "الحي", p?.district, "text", 'required maxlength="80"')}${formField("price", "السعر بالدينار العراقي", p?.price, "number", 'required min="1" max="999999999999"')}${formField("area", "المساحة م²", p?.area, "number", 'required min="1" max="1000000"')}${formField("rooms", "عدد الغرف", p?.rooms || 3, "number", 'required min="1" max="100"')}${formField("baths", "عدد الحمامات", p?.baths || 2, "number", 'required min="1" max="50"')}${formField("floors", "عدد الطوابق", p?.floors || 1, "number", 'required min="1" max="100"')}${formField("phone", "رقم الاتصال", p?.phone || state.settings.phone, "tel", 'pattern="[+0-9 ()-]{7,25}" placeholder="07xxxxxxxxx"')}${formField("lat", "خط العرض للموقع التقريبي", p?.lat || 32.616, "number", 'required step="any" min="-85" max="85"')}${formField("lon", "خط الطول", p?.lon || 44.024, "number", 'required step="any" min="-180" max="180"')}<label class="check full"><input type="checkbox" name="furnished" ${p?.furnished ? "checked" : ""}> العقار مفروش (للإيجار)</label><label class="full">تفاصيل العقار<textarea name="description" required maxlength="3000">${esc(p?.description)}</textarea></label><label class="full">صور العقار (حتى ٨ صور)<input type="file" name="photos" accept="image/jpeg,image/png,image/webp" multiple ${p ? "" : "required"}><small class="muted">${p ? "اترك الحقل فارغاً للاحتفاظ بالصور الحالية." : ""} تُضغط الصور قبل الحفظ. حتى ١٠ ميغابايت للصورة.</small><div class="upload-preview" id="uploads">${p ? p.photos.map((src) => photo(src, "الصورة الحالية")).join("") : ""}</div></label><button class="full">${p ? "حفظ التعديلات" : "نشر على هذا الجهاز"}</button></form></div>`;
}
function projects() {
  return `${head("معرض أعمالنا", esc(state.settings.about))}<div class="tabs" id="project-tabs">${["كل المشاريع", "بناء", "ترميم", "تشطيبات", "تصميم معماري"].map((v, i) => `<button class="${i === 0 ? "selected" : ""}" data-category="${esc(v)}">${v}</button>`).join("")}</div><div class="grid" id="projects-grid">${state.projects.map((p) => projectCard(p)).join("") || empty("معرض الأعمال فارغ")}</div><div class="banner"><div><h2>خلّ مشروعك القادم ويانا</h2><p>بناء وترميم وتشطيبات، حسب تفاصيل مشروعك.</p></div><a class="button" href="#quote">اطلب تسعير مشروعك</a></div>`;
}
function project(id) {
  const p = state.projects.find((p) => p.id === id);
  if (!p) return empty("المشروع غير موجود");
  return `${head("تفاصيل مشروع بناء")}<div class="two"><section><div class="project-hero">${photo(p.photos[0], p.title)}</div><div class="panel"><h1>${esc(p.title)}</h1><p>${esc(p.city)} • ${esc(p.category)}</p><div class="facts"><div><b>${p.area} م²</b>المساحة</div><div><b>${p.duration} أشهر</b>مدة التنفيذ</div></div><p style="white-space:pre-line">${esc(p.description)}</p>${p.demo ? '<p class="note">مشروع توضيحي وصور تجريبية، استبدلها بأعمالك.</p>' : ""}</div>${p.before ? `<div class="section-head"><h2>قبل وبعد</h2></div><div class="grid" style="grid-template-columns:1fr 1fr"><div class="card">${photo(p.before, "قبل التنفيذ", 'class="gallery-main"')}<div class="card-content">قبل التنفيذ</div></div><div class="card">${photo(p.photos[0], "بعد التنفيذ", 'class="gallery-main"')}<div class="card-content">بعد التنفيذ</div></div>` : ""}<div class="section-head"><h2>صور المشروع</h2></div><div class="grid">${p.photos.map((src) => `<a href="${esc(safePhoto(src))}" target="_blank" rel="noopener">${photo(src, p.title, 'style="width:100%;height:180px;object-fit:cover;border-radius:12px"')}</a>`).join("")}</div></section><aside><div class="panel"><h3>مراحل العمل</h3><div class="steps" style="grid-template-columns:1fr"><div><b>الأساسات</b>التحضير وأعمال الأسس</div><div><b>الهيكل</b>الهيكل والبناء</div><div><b>التشطيبات</b>الإكساء والتجهيز والتسليم</div></div><a class="button" href="#quote">اطلب عرض سعر لمشروعك</a></div></aside></div>`;
}
function quote() {
  return `<div class="form-wrap">${head("اطلب خدمة بناء", "سجل تفاصيل مشروعك وارفق المخطط أو الصور")}<form id="quote-form" class="panel form-grid"><label class="full">اختر الخدمة<select name="service">${["بناء من الصفر", "ترميم", "تشطيبات", "تصميم معماري"].map((t) => `<option>${t}</option>`).join("")}</select></label>${formField("name", "الاسم", state.profile.name, "text", 'required maxlength="80"')}${formField("phone", "رقم الموبايل", state.profile.phone, "tel", 'required pattern="[+0-9 ()-]{7,25}"')}${formField("city", "المحافظة والحي", "", "text", 'required maxlength="150"')}${formField("area", "المساحة التقريبية م²", "", "number", 'required min="1" max="1000000"')}<label class="full">وصف العمل المطلوب<textarea name="description" required maxlength="3000" placeholder="وضح نوع العمل والتفاصيل المهمة"></textarea></label><label class="full">المخطط أو الصور (حتى ٥ صور)<input type="file" name="photos" accept="image/jpeg,image/png,image/webp" multiple><div class="upload-preview" id="uploads"></div></label><p class="note full">يُحفظ الطلب هنا بحالة «مسجل محلياً». يمكنك مشاركته عبر واتساب مع رقم المكتب عند ضبطه.</p><button class="full">حفظ طلب التسعير</button></form></div>`;
}
function projectForm(id) {
  const p = state.projects.find((i) => i.id === id);
  return `<div class="form-wrap">${head(p ? "تعديل المشروع" : "أضف عمل من أعمالك")}<form id="project-form" data-id="${p ? esc(p.id) : ""}" class="panel form-grid">${formField("title", "عنوان المشروع", p?.title, "text", 'required maxlength="100"')}<label>التصنيف<select name="category">${["بناء", "ترميم", "تشطيبات", "تصميم معماري"].map((v) => `<option ${p?.category === v ? "selected" : ""}>${v}</option>`).join("")}</select></label>${formField("city", "المحافظة والحي", p?.city, "text", 'required maxlength="100"')}${formField("area", "المساحة م²", p?.area, "number", 'required min="1" max="1000000"')}${formField("duration", "مدة التنفيذ بالأشهر", p?.duration || 1, "number", 'required min="0.5" step="0.5" max="120"')}<label class="full">شرح المشروع<textarea name="description" required maxlength="3000">${esc(p?.description)}</textarea></label><label class="full">صور العمل / بعد التنفيذ<input name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple ${p ? "" : "required"}><small>حتى ٨ صور. اتركه فارغاً للاحتفاظ بصور المشروع الحالي.</small><div class="upload-preview" id="uploads"></div></label><label class="full">صورة قبل التنفيذ (اختياري)<input type="file" name="before" accept="image/jpeg,image/png,image/webp"></label>${p?.before ? '<label class="check full"><input type="checkbox" name="removeBefore">حذف صورة قبل التنفيذ الحالية</label>' : ""}<button class="full">حفظ المشروع</button></form></div>`;
}
function requestCard(r) {
  return `<div class="request"><div><span class="badge">${r.status === "cancelled" ? "ملغي" : "مسجل محلياً"}</span><h3>${esc(r.title)}</h3><div class="muted">${esc(r.name)} • ${esc(r.phone)}</div><p>${r.kind === "visit" ? `موعد مقترح ${esc(r.date)} ${esc(r.time)}` : `${esc(r.city)} • ${r.area} م²`}</p></div><div class="actions"><button class="secondary" data-request="${esc(r.id)}">التفاصيل</button>${r.status !== "cancelled" ? `<button class="secondary" data-whatsapp="${esc(r.id)}">مشاركة واتساب</button><button class="danger" data-cancel="${esc(r.id)}">إلغاء</button>` : ""}</div></div>`;
}
function account() {
  return `${head("حسابي ومتابعة الطلبات", "ملف محلي بدون تسجيل دخول أو مزامنة بين الأجهزة")}<div class="quick"><a href="#favorites"><b>♡</b>المفضلة (${state.favorites.length})</a><a href="#manage"><b>▦</b>إدارة المحتوى</a><a href="#add-project"><b>＋</b>أضف مشروع</a><a href="#settings"><b>⚙</b>الإعدادات والنسخ الاحتياطي</a></div><div class="panel"><h2>معلوماتي</h2><form id="profile-form" class="form-grid">${formField("name", "الاسم", state.profile.name, "text", 'maxlength="80"')}${formField("phone", "الهاتف", state.profile.phone, "tel", 'pattern="[+0-9 ()-]{7,25}"')}<button>حفظ معلوماتي</button></form></div><div class="panel"><h2>طلبات المعاينة والبناء</h2>${state.requests.length ? state.requests.slice().reverse().map(requestCard).join("") : empty("لم تسجل أي طلب بعد")}</div>`;
}
function settings() {
  return `<div class="form-wrap">${head("الإعدادات والنسخ الاحتياطي")}<form class="panel form-grid" id="settings-form">${formField("phone", "رقم المكتب للاتصال وواتساب", state.settings.phone, "tel", 'pattern="[+0-9 ()-]{7,25}" placeholder="+9647xxxxxxxxx"')}<label class="full">نبذة عن خدماتك<textarea name="about" maxlength="1000">${esc(state.settings.about)}</textarea></label><button>حفظ الإعدادات</button></form><div class="panel"><h2>نسخة بياناتك</h2><p>صدّر نسخة دورياً حتى تحتفظ بالإعلانات والصور والطلبات. استيراد نسخة يستبدل محتوى هذا الجهاز بعد التأكيد.</p><button id="export-data">تنزيل نسخة احتياطية</button><label style="margin-top:20px">استيراد ملف JSON<input type="file" id="import-data" accept="application/json,.json"></label></div><div class="panel"><h3>بيانات العرض التجريبية</h3><p>احذف الإعلانات والمشاريع النموذجية عندما تضيف محتواك.</p><button id="remove-demo" class="danger">حذف البيانات التجريبية</button></div><p class="note">إدارة المحتوى هنا محلية ومتاحة لمستخدم المتصفح. لوحة الإدارة المشتركة والحسابات تحتاج ربط خدمة قاعدة بيانات.</p></div>`;
}
function mapPage() {
  return `${head("البحث على الخريطة", "اختر عقاراً لعرض موقعه التقريبي. تحتاج الخريطة إلى الإنترنت.")}<div class="two"><div class="panel"><label>اختر العقار<select id="map-select">${state.listings.map((p) => `<option value="${esc(p.id)}">${esc(p.title)} — ${money(p.price)}</option>`).join("")}</select></label><div id="map-display" style="margin-top:20px"></div></div><div id="map-card"></div></div>`;
}
function updateMap() {
  const p = state.listings.find((p) => p.id === $("#map-select").value);
  $("#map-display").innerHTML = p
    ? mapEmbed(p.lat, p.lon)
    : empty("أضف عقاراً لعرض موقعه");
  $("#map-card").innerHTML = p ? listingCard(p) : "";
}
function render() {
  const [path, id] = location.hash.slice(1).split("?")[0].split("/");
  const route = path || "home";
  const routes = {
    home,
    sale: () => listings("sale"),
    rent: () => listings("rent"),
    property: () => property(id),
    add: () => listingForm(),
    edit: () => listingForm(id),
    projects,
    project: () => project(id),
    quote,
    account,
    settings,
    map: mapPage,
    favorites: () =>
      `${head("العقارات المفضلة")}<div class="grid">${
        state.listings
          .filter((i) => state.favorites.includes(i.id))
          .map((i) => listingCard(i))
          .join("") || empty("أضف عقارات للمفضلة من رمز القلب")
      }</div>`,
    manage: () =>
      `${head("إدارة المحتوى", "إدارة محلية لمحتوى هذا المتصفح")}<div class="actions"><a class="button" href="#add">أضف عقار</a><a class="button secondary" href="#add-project">أضف مشروع</a></div><h2>العقارات</h2><div class="grid" style="margin-top:20px">${state.listings.map((i) => listingCard(i, true)).join("") || empty("ماكو عقارات")}</div><h2 style="margin:35px 0 20px">أعمال البناء</h2><div class="grid">${state.projects.map((i) => projectCard(i, true)).join("") || empty("ماكو مشاريع")}</div>`,
    "add-project": () => projectForm(),
    "edit-project": () => projectForm(id),
  };
  $("#app").innerHTML = (routes[route] || (() => empty("الصفحة غير موجودة")))();
  document
    .querySelectorAll("header nav a,.bottom a")
    .forEach((a) => a.classList.toggle("active", a.hash === `#${route}`));
  if (route === "sale" || route === "rent") {
    filterListings(route);
    $("#filters").oninput = () => filterListings(route);
    $("#filters").onsubmit = (e) => e.preventDefault();
  }
  if (route === "map") updateMap();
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
  const p = state.listings.find((p) => p.id === id);
  const date = new Date().toLocaleDateString("en-CA");
  modal(
    `<h2>طلب معاينة</h2><p>${esc(p.title)}</p><form id="visit-form" data-id="${esc(id)}" class="form-grid">${formField("name", "الاسم", state.profile.name, "text", 'required maxlength="80"')}${formField("phone", "الهاتف", state.profile.phone, "tel", 'required pattern="[+0-9 ()-]{7,25}"')}${formField("date", "اليوم المقترح", "", "date", `required min="${date}"`)}${formField("time", "الوقت المقترح", "", "time", "required")}<p class="note full">يُحفظ كموعد مقترح على الجهاز، ويحتاج إلى تواصل مع صاحب العقار لتأكيده.</p><button class="full">حفظ طلب المعاينة</button></form>`,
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
    "طلب عبر دار وعمار",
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
      await change((s) => {
        s.favorites = s.favorites.includes(b.dataset.favorite)
          ? s.favorites.filter((id) => id !== b.dataset.favorite)
          : [...s.favorites, b.dataset.favorite];
      });
      const pos = window.scrollY;
      render();
      window.scrollTo(0, pos);
      toast("تم تحديث المفضلة");
    }
    if (b.dataset.photo) $("#main-photo").src = b.dataset.photo;
    if (b.dataset.visit) visitDialog(b.dataset.visit);
    if (b.dataset.contact) {
      const p = state.listings.find((i) => i.id === b.dataset.contact);
      const phone = p.phone || state.settings.phone;
      if (!phone) toast("لم يُضف رقم اتصال لهذا العقار بعد");
      else location.href = "tel:" + phone.replace(/[^+0-9]/g, "");
    }
    if (b.dataset.share) {
      const url = location.href;
      try {
        if (navigator.share)
          await navigator.share({ title: "عقار من دار وعمار", url });
        else {
          await navigator.clipboard.writeText(url);
          toast("تم نسخ الرابط");
        }
      } catch (e) {
        if (e.name !== "AbortError")
          modal(
            `<h3>رابط العقار</h3><p>الإعلانات المحلية تحتاج تصدير البيانات حتى تظهر على جهاز آخر.</p><input readonly value="${esc(url)}">`,
          );
      }
    }
    if (b.dataset.category) {
      document
        .querySelectorAll("[data-category]")
        .forEach((t) => t.classList.toggle("selected", t === b));
      $("#projects-grid").innerHTML =
        state.projects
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
      confirmAction("حذف المشروع من هذا الجهاز؟", () =>
        change((s) => {
          s.projects = s.projects.filter(
            (i) => i.id !== b.dataset.deleteProject,
          );
        }),
      );
    if (b.dataset.cancel)
      confirmAction("إلغاء هذا الطلب؟", () =>
        change((s) => {
          s.requests.find((r) => r.id === b.dataset.cancel).status =
            "cancelled";
        }),
      );
    if (b.dataset.request) {
      const r = state.requests.find((r) => r.id === b.dataset.request);
      modal(
        `<h2>تفاصيل الطلب</h2><p style="white-space:pre-line">${esc(requestText(r))}</p><div class="upload-preview">${r.photos.map((src) => photo(src, "مرفق الطلب")).join("")}</div>`,
      );
    }
    if (b.dataset.whatsapp) {
      const r = state.requests.find((r) => r.id === b.dataset.whatsapp);
      const p = state.listings.find((p) => p.id === r.listingId);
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
      const existing = state.listings.find((p) => p.id === form.dataset.id);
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
        photos: uploaded.length ? uploaded : existing?.photos || [],
        demo: false,
      };
      if (!p.photos.length) throw new Error("أضف صورة واحدة على الأقل");
      await change((s) => {
        const index = s.listings.findIndex((i) => i.id === p.id);
        if (index < 0) s.listings.unshift(p);
        else s.listings[index] = p;
      });
      location.hash = "property/" + p.id;
    }
    if (form.id === "project-form") {
      const existing = state.projects.find((p) => p.id === form.dataset.id);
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
      await change((s) => {
        const index = s.projects.findIndex((i) => i.id === p.id);
        if (index < 0) s.projects.unshift(p);
        else s.projects[index] = p;
      });
      location.hash = "project/" + p.id;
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
            state.listings.find((p) => p.id === form.dataset.id).title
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
        status: "local",
        createdAt: new Date().toISOString(),
      };
      await change((s) => s.requests.push(r));
      if ($("#dialog").open) $("#dialog").close();
      location.hash = "account";
    }
    if (form.id === "profile-form") {
      await change((s) => {
        s.profile = { name: get("name"), phone: get("phone") };
      });
    }
    if (form.id === "settings-form") {
      await change((s) => {
        s.settings = { phone: get("phone"), about: get("about") };
      });
    }
    toast("تم الحفظ على هذا الجهاز");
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
      container.innerHTML = previews
        .map((src) => photo(src, "صورة مختارة"))
        .join("");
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
    render();
    if ("serviceWorker" in navigator && location.protocol !== "file:")
      navigator.serviceWorker.register("./sw.js").catch(() => {});
  } catch (e) {
    $("#app").innerHTML =
      '<div class="panel"><h1>تعذر فتح تخزين المتصفح</h1><p>افتح الموقع بمتصفح عادي واسمح بتخزين بيانات المواقع. عند التشغيل محلياً استخدم خادماً محلياً أو ارفع الملفات على GitHub Pages.</p></div>';
  }
}
start();
