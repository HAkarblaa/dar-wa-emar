"use strict";
/* دليل الخدمات (أسطوات، مهندسون ومقاولون، مواد البناء) والمجمعات السكنية.
   البيانات بخادم dar.hakrb.cc: الجداول dar_pros وdar_pro_requests وdar_complex_units،
   والعمليات عبر dar_platform (pro_submit, pro_mine, admin_pro_review, admin_pro_status,
   unit_save, unit_delete). راجع docs/directory-backend.md. */

const DIR_SECTIONS = {
  crafts: {
    title: "الأسطوات", icon: "tools", color: "blue",
    hint: "اختار الصنف حتى تشوف الأسطوات وأرقامهم وصور شغلهم.",
    cats: [
      ["builder", "أسطة بناء", "brick"], ["plaster", "أسطة لبخ", "paint"],
      ["gypsum", "أسطة جص", "layers"], ["ceramic", "أسطة سيراميك", "area"],
      ["marble", "أسطة مرمر", "compass"], ["electric", "كهربائي", "target"],
      ["plumbing", "صحيات (سبّاك)", "tools"], ["painter", "صبّاغ", "paint"],
      ["smith", "حدّاد ونجّار", "settings"],
    ],
  },
  engineering: {
    title: "مهندسون ومقاولون", icon: "compass", color: "green",
    hint: "مكاتب ومهندسين ومقاولين، كل واحد بسيرته وصور مشاريعه.",
    cats: [
      ["contracting-office", "مكاتب مقاولات", "crane"], ["engineering-office", "مكاتب هندسية", "buildings"],
      ["contractor", "مقاول", "user"], ["civil", "مهندس مدني", "compass"],
      ["architect", "مهندس معماري", "edit"], ["electrical", "مهندس كهرباء", "target"],
    ],
  },
  materials: {
    title: "مواد البناء", icon: "layers", color: "brown",
    hint: "محلات مواد البناء. المحل الواحد يگدر يكون بأكثر من صنف.",
    cats: [
      ["steel", "حديد", "layers"], ["cement", "سمنت", "brick"], ["bricks", "طابوق", "brick"],
      ["tiles", "كاشي وسيراميك", "area"], ["sanitary", "صحيات", "tools"],
      ["electrical-supplies", "كهربائيات", "target"],
    ],
  },
  complex: { title: "المجمعات السكنية", icon: "buildings", color: "purple", hint: "", cats: [] },
};
const UNIT_STATUS = { available: "متوفر", sold: "انباع", rented: "انأجر" };

const dirState = {
  items: [], units: [], mine: [], requests: [], loaded: false, error: "",
  accountError: "", city: "", unitFilter: "", identity: null,
};

function dirCat(section, key) {
  return DIR_SECTIONS[section]?.cats.find((c) => c[0] === key);
}
function dirCatLabels(item) {
  return (item.categories || []).map((k) => dirCat(item.section, k)?.[1]).filter(Boolean);
}
function dirIsMine(item) {
  return listingAdmin || dirState.mine.includes(item.id);
}
function dirPhone(value) {
  return String(value || "").replace(/[^+0-9]/g, "").slice(0, 20);
}
function dirWhatsapp(value) {
  let n = dirPhone(value).replace(/^\+/, "");
  if (n.startsWith("00")) n = n.slice(2);
  if (n.startsWith("0")) n = "964" + n.slice(1);
  return /^[0-9]{8,15}$/.test(n) ? "https://wa.me/" + n : "";
}
function dirDirections(item) {
  return validCoordinates(item.lat, item.lon)
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(Number(item.lat) + "," + Number(item.lon))}`
    : "";
}
function dirBack(title, href) {
  return `<div class="detail-heading"><a class="icon-button" href="${esc(href)}" aria-label="رجوع">${icon("arrow")}</a><h1>${esc(title)}</h1></div>`;
}
function dirNotice() {
  return dirState.error ? `<p class="note">${esc(dirState.error)}</p>` : "";
}
function dirCityFilter(items) {
  const cities = items.map((i) => i.governorate);
  return `<label class="location-select dir-filter">${icon("pin")}<select id="dir-city" aria-label="المحافظة"><option value="">كل المحافظات</option>${provinceOptions(dirState.city, cities)}</select></label>`;
}
function dirByCity(items) {
  return items.filter((i) => !dirState.city || provinceKey(i.governorate || "") === provinceKey(dirState.city));
}
function unitsOf(complexId) {
  return dirState.units.filter((u) => u.complexId === complexId);
}
function complexStats(item) {
  const units = unitsOf(item.id).filter((u) => u.status === "available");
  const sale = units.filter((u) => u.type === "sale");
  const prices = sale.map((u) => Number(u.price)).filter((n) => n > 0);
  return {
    total: Number(item.totalUnits) || 0,
    sale: sale.length,
    rent: units.filter((u) => u.type === "rent").length,
    min: prices.length ? Math.min(...prices) : 0,
    max: prices.length ? Math.max(...prices) : 0,
  };
}

/* تحميل البيانات */
async function dirPagedRead(table, fields) {
  const out = [];
  for (let offset = 0; ; offset += 100) {
    const page = await cloudResult(listingCloud.from(table).select(fields).order("id").range(offset, offset + 99));
    out.push(...page);
    if (page.length < 100) break;
  }
  return out;
}
async function loadDirectory() {
  try {
    const rows = await dirPagedRead("dar_pros", "id,revision,details,updated_at");
    dirState.items = await Promise.all(rows.map((r) =>
      hydrateCloudImages({ ...r.details, id: r.id, cloudRevision: r.revision, updatedAt: r.updated_at })));
    const units = await dirPagedRead("dar_complex_units", "id,complex_id,details,updated_at");
    dirState.units = units.map((u) => ({ ...u.details, id: u.id, complexId: u.complex_id, updatedAt: u.updated_at }));
    dirState.error = "";
  } catch {
    dirState.error = "دليل الخدمات والمجمعات قيد التجهيز حالياً. جرّب بعد شوية.";
  }
  dirState.loaded = true;
}
async function loadDirectoryAccount() {
  const id = listingUser?.id || null;
  if (dirState.identity !== id) {
    dirState.identity = id;
    dirState.mine = [];
    dirState.requests = [];
  }
  dirState.accountError = "";
  if (!id) return;
  const errors = [];
  await Promise.all([
    platformCall("pro_mine").then((ids) => {
      if (dirState.identity === id) dirState.mine = Array.isArray(ids) ? ids : [];
    }).catch(() => errors.push("حساباتي بالدليل")),
    cloudResult(listingCloud.from("dar_pro_requests")
      .select("id,pro_id,details,status,created_at,published_id,review_note")
      .order("created_at", { ascending: false }).order("id").range(0, 29))
      .then(async (rows) => {
        const requests = await Promise.all(rows.map(async (r) => ({
          ...r, details: await hydrateCloudImages({ ...r.details }),
        })));
        if (dirState.identity === id) dirState.requests = requests;
      }).catch(() => errors.push("طلبات الدليل")),
  ]);
  if (errors.length) dirState.accountError = "تعذر تحميل: " + errors.join("، ") + ".";
}

/* الصفحات */
function dirCard(item) {
  const labels = dirCatLabels(item);
  return `<article class="pro-card"><a href="#pro/${esc(item.id)}">${photo(item.photos?.[0] || "icon.svg", item.name)}</a><div class="pro-card-body"><h3><a href="#pro/${esc(item.id)}">${esc(item.name)}</a></h3><p class="pro-cats">${esc(labels.join(" • "))}</p><p>${icon("pin", "gold")} ${esc(item.governorate)}${item.district ? " • " + esc(item.district) : ""}</p>${Number(item.years) > 0 ? `<p>خبرة ${localNumber(item.years)} سنة</p>` : ""}<div class="pro-actions"><a class="button" href="tel:${esc(dirPhone(item.phone))}">${icon("phone")} اتصال</a><a class="button secondary" href="#pro/${esc(item.id)}">التفاصيل</a></div></div></article>`;
}
function dirSectionPage(section) {
  const s = DIR_SECTIONS[section];
  if (!s || section === "complex") return section === "complex" ? complexesPage() : empty("القسم غير موجود");
  const cat = decodeURIComponent(location.hash.split("?")[0].split("/")[2] || "");
  if (cat) return dirListPage(section, cat);
  const items = dirState.items.filter((i) => i.section === section);
  return `${dirBack(s.title, "#home")}${dirNotice()}<p class="muted">${esc(s.hint)}</p><div class="cat-grid">${s.cats.map(([key, label, ic]) => {
    const n = items.filter((i) => (i.categories || []).includes(key)).length;
    return `<a href="#pros/${section}/${key}">${icon(ic)}<b>${esc(label)}</b><small>${localNumber(n)} حساب</small></a>`;
  }).join("")}</div><a class="button wide dir-join" href="#pro-join">${icon("user")} سجّل خدمتك بهذا القسم</a>`;
}
function dirListPage(section, cat) {
  const c = dirCat(section, cat);
  if (!c) return empty("الصنف غير موجود");
  const all = dirState.items.filter((i) => i.section === section && (i.categories || []).includes(cat));
  const items = dirByCity(all);
  return `${dirBack(c[1], "#pros/" + section)}${dirNotice()}<div class="dir-tools">${dirCityFilter(all)}<a class="button secondary" href="#map" data-map-layer-link="${section}" data-map-cat-link="${cat}">${icon("map")} على الخريطة</a></div><div class="pro-list">${items.map(dirCard).join("") || empty("ماكو حسابات بهذا الصنف بعد.")}</div><a class="button wide dir-join" href="#pro-join">${icon("user")} سجّل خدمتك</a>`;
}
function dirProPage(id) {
  const item = dirState.items.find((i) => i.id === id);
  if (!item) return dirState.loaded ? empty("الحساب غير موجود أو انشال.") : '<p role="status">جارٍ التحميل…</p>';
  if (item.section === "complex") return complexPage(item);
  const s = DIR_SECTIONS[item.section];
  const wa = dirWhatsapp(item.whatsapp || item.phone);
  const dir = dirDirections(item);
  return `${dirBack(s?.title || "التفاصيل", "#pros/" + item.section)}<div class="pro-hero">${photo(item.photos?.[0] || "icon.svg", item.name, 'class="pro-avatar"')}<div><h1>${esc(item.name)}</h1><p>${esc(dirCatLabels(item).join(" • "))}${Number(item.years) > 0 ? ` • خبرة ${localNumber(item.years)} سنة` : ""}</p><p>${icon("pin", "gold")} ${esc(item.governorate)}${item.district ? " • " + esc(item.district) : ""}</p><span class="badge">${icon("check")} موثّق من الإدارة</span></div></div><div class="contact-row"><a class="button" href="tel:${esc(dirPhone(item.phone))}">${icon("phone")} اتصال</a>${wa ? `<a class="button secondary" href="${esc(wa)}" target="_blank" rel="noopener">${icon("send")} واتساب</a>` : ""}${dir ? `<a class="button secondary" href="${esc(dir)}" target="_blank" rel="noopener">${icon("map")} الاتجاهات</a>` : ""}</div><p class="dir-phone" dir="ltr">${esc(item.phone)}</p>${item.about ? `<div class="panel"><h2>${icon("edit", "gold")} ${item.section === "engineering" ? "السيرة الذاتية" : "نبذة عن الشغل"}</h2><p class="pre-line">${esc(item.about)}</p></div>` : ""}${(item.photos || []).length && item.photos[0] !== "icon.svg" ? `<div class="panel"><h2>${icon("image", "gold")} ${item.section === "materials" ? "صور المحل" : "صور الشغل"}</h2><div class="dir-gallery">${item.photos.map((src) => `<button class="gallery-open" data-enlarge="${esc(safePhoto(src))}" aria-label="تكبير الصورة">${photo(src, item.name)}</button>`).join("")}</div></div>` : ""}${dirOwnerTools(item)}`;
}
function dirOwnerTools(item) {
  if (!dirIsMine(item)) return "";
  return `<div class="panel dir-owner"><h3>إدارة الحساب</h3><div class="actions"><a class="button secondary" href="#pro-join/${esc(item.id)}">${icon("edit")} طلب تعديل البيانات</a>${listingAdmin ? `<button class="secondary" data-dir-status="${esc(item.id)}" data-status="suspended">إيقاف الحساب</button><button class="danger" data-dir-status="${esc(item.id)}" data-status="deleted">حذف الحساب</button>` : ""}</div><p class="muted">تعديل البيانات يرجع للمراجعة قبل ما يبين.${item.section === "complex" ? " إضافة البيوت وتحديثها تبين فوراً." : ""}</p></div>`;
}

/* المجمعات */
function complexCard(item) {
  const st = complexStats(item);
  return `<article class="cx-card"><a href="#complex/${esc(item.id)}">${photo(item.photos?.[0] || "icon.svg", item.name)}</a><div class="cx-body"><h3><a href="#complex/${esc(item.id)}">${esc(item.name)}</a></h3><p>${icon("pin", "gold")} ${esc(item.governorate)}${item.district ? " • " + esc(item.district) : ""}</p>${complexStatsHtml(st)}${st.min ? `<p>أسعار البيع: من <b>${shortPrice(st.min)}</b>${st.max > st.min ? ` لـ <b>${shortPrice(st.max)}</b>` : ""}</p>` : ""}<a class="button" href="#complex/${esc(item.id)}">تفاصيل المجمع</a></div></article>`;
}
function complexStatsHtml(st) {
  return `<div class="cx-stats"><div><b>${localNumber(st.total)}</b>كل البيوت</div><div><b>${localNumber(st.sale)}</b>متوفر للبيع</div><div><b>${localNumber(st.rent)}</b>للإيجار</div></div>`;
}
function complexesPage() {
  const all = dirState.items.filter((i) => i.section === "complex");
  const items = dirByCity(all);
  return `${dirBack("المجمعات السكنية", "#home")}${dirNotice()}<p class="muted">كل مجمع بمحافظته، وكم بيت باقي وأسعار البيوت. أصحاب المجمعات يحدّثون بيوتهم بأنفسهم.</p><div class="dir-tools">${dirCityFilter(all)}<a class="button secondary" href="#map" data-map-layer-link="complex">${icon("map")} على الخريطة</a></div><div class="cx-list">${items.map(complexCard).join("") || empty("ماكو مجمعات مسجّلة بهذه المحافظة بعد.")}</div><a class="button wide dir-join" href="#pro-join/new-complex">${icon("buildings")} سجّل مجمعك السكني</a>`;
}
function complexPageById(id) {
  const item = dirState.items.find((i) => i.id === id && i.section === "complex");
  if (!item) return dirState.loaded ? empty("المجمع غير موجود أو انشال.") : '<p role="status">جارٍ التحميل…</p>';
  return complexPage(item);
}
function unitRow(u, manage) {
  const price = u.type === "rent" ? shortPrice(u.price, "rent") : shortPrice(u.price);
  const done = u.status !== "available";
  return `<div class="unit ${done ? "unit-done" : ""}"><div><b>بيت ${localNumber(u.area)} م² • ${localNumber(u.rooms)} غرف${Number(u.baths) ? ` • ${localNumber(u.baths)} حمامات` : ""}</b><small>${u.block ? "بلوك " + esc(u.block) : ""}${u.block && u.number ? " • " : ""}${u.number ? "رقم " + esc(u.number) : ""}${u.note ? " • " + esc(u.note) : ""}</small></div><div class="unit-side">${done ? `<span class="tag tag-done">${UNIT_STATUS[u.status] || ""}</span>` : `<span class="tag ${u.type === "rent" ? "tag-rent" : "tag-sale"}">${u.type === "rent" ? "للإيجار" : "للبيع"}</span><b>${price}</b>`}</div>${manage ? `<div class="unit-tools"><button class="secondary" data-unit-edit="${esc(u.id)}">${icon("edit")} تعديل</button>${done ? `<button class="secondary" data-unit-mark="${esc(u.id)}" data-status="available">رجّعه متوفر</button>` : `<button class="secondary" data-unit-mark="${esc(u.id)}" data-status="${u.type === "rent" ? "rented" : "sold"}">${u.type === "rent" ? "انأجر" : "انباع"}</button>`}<button class="danger" data-unit-delete="${esc(u.id)}">حذف</button></div>` : ""}</div>`;
}
function complexPage(item) {
  const st = complexStats(item);
  const manage = dirIsMine(item) && platformReady();
  const order = { available: 0, rented: 1, sold: 2 };
  const units = unitsOf(item.id)
    .filter((u) => !dirState.unitFilter || (u.type === dirState.unitFilter && u.status === "available"))
    .filter((u) => manage || u.status === "available" || dirState.unitFilter === "")
    .sort((a, b) => (order[a.status] ?? 3) - (order[b.status] ?? 3) || Number(a.price) - Number(b.price));
  const wa = dirWhatsapp(item.whatsapp || item.phone);
  const dir = dirDirections(item);
  return `${dirBack(item.name, "#complexes")}<article class="cx-card cx-detail">${photo(item.photos?.[0] || "icon.svg", item.name)}<div class="cx-body"><p>${icon("pin", "gold")} ${esc(item.governorate)}${item.district ? " • " + esc(item.district) : ""}</p>${complexStatsHtml(st)}${st.min ? `<p>أسعار البيع: من <b>${shortPrice(st.min)}</b>${st.max > st.min ? ` لـ <b>${shortPrice(st.max)}</b>` : ""}</p>` : ""}<div class="contact-row"><a class="button" href="tel:${esc(dirPhone(item.phone))}">${icon("phone")} اتصال</a>${wa ? `<a class="button secondary" href="${esc(wa)}" target="_blank" rel="noopener">${icon("send")} واتساب</a>` : ""}${dir ? `<a class="button secondary" href="${esc(dir)}" target="_blank" rel="noopener">${icon("map")} الموقع</a>` : ""}</div></div></article>${item.about ? `<div class="panel"><h2>${icon("edit", "gold")} عن المجمع</h2><p class="pre-line">${esc(item.about)}</p></div>` : ""}<div class="panel"><h2>${icon("home", "gold")} البيوت</h2><div class="chip-row">${[["", "الكل"], ["sale", "للبيع"], ["rent", "للإيجار"]].map(([v, t]) => `<button class="chip ${dirState.unitFilter === v ? "selected" : ""}" data-unit-filter="${v}">${t}</button>`).join("")}</div>${manage ? `<button class="wide" data-unit-add="${esc(item.id)}">${icon("plus")} أضف بيت للمجمع</button>` : ""}<div class="unit-list">${units.map((u) => unitRow(u, manage)).join("") || empty("ماكو بيوت مضافة بهذا الاختيار.")}</div></div>${(item.photos || []).length > 1 ? `<div class="panel"><h2>${icon("image", "gold")} صور المجمع</h2><div class="dir-gallery">${item.photos.map((src) => `<button class="gallery-open" data-enlarge="${esc(safePhoto(src))}" aria-label="تكبير الصورة">${photo(src, item.name)}</button>`).join("")}</div></div>` : ""}${dirOwnerTools(item)}`;
}
function unitForm(complexId, unit = null) {
  const u = unit || { type: "sale", status: "available", rooms: 3, baths: 2 };
  modal(`<h2>${unit ? "تعديل بيت" : "أضف بيت للمجمع"}</h2><form id="unit-form" class="form-grid" data-complex="${esc(complexId)}" data-id="${unit ? esc(unit.id) : ""}"><label>النوع<select name="type"><option value="sale" ${u.type === "sale" ? "selected" : ""}>للبيع</option><option value="rent" ${u.type === "rent" ? "selected" : ""}>للإيجار</option></select></label>${formField("price", "السعر بالدينار (الإيجار شهري)", u.price, "number", 'required min="1" max="999999999999"')}${formField("area", "المساحة م²", u.area, "number", 'required min="1" max="100000"')}${formField("rooms", "عدد الغرف", u.rooms, "number", 'required min="1" max="50"')}${formField("baths", "عدد الحمامات", u.baths, "number", 'min="0" max="50"')}${formField("block", "البلوك (اختياري)", u.block, "text", 'maxlength="20"')}${formField("number", "رقم البيت (اختياري)", u.number, "text", 'maxlength="20"')}<label>الحالة<select name="status">${Object.entries(UNIT_STATUS).map(([k, t]) => `<option value="${k}" ${u.status === k ? "selected" : ""}>${t}</option>`).join("")}</select></label><label class="full">ملاحظة (اختياري)<input name="note" maxlength="120" value="${esc(u.note)}"></label><button class="full">حفظ البيت</button></form>`);
}

/* التسجيل */
function dirCatsMarkup(section, selected = []) {
  const s = DIR_SECTIONS[section];
  if (!s.cats.length) return '<p class="muted">المجمع يسجّل مرة وحدة، وبعد الموافقة تضيف البيوت من صفحة المجمع.</p>';
  return `<div class="chip-choices">${s.cats.map(([k, label]) => `<label><input type="checkbox" name="cats" value="${k}" ${selected.includes(k) ? "checked" : ""}><span>${esc(label)}</span></label>`).join("")}</div>`;
}
function dirJoinPage(id) {
  if (!listingUser) {
    returnAfterListingLogin = location.hash;
    return `${dirBack("سجّل خدمتك", "#home")}<div class="panel"><p>سجّل دخول حتى تسجّل خدمتك أو مجمعك.</p><a class="button" href="#listing-login">تسجيل الدخول</a> <a class="button secondary" href="#signup">إنشاء حساب</a></div>`;
  }
  if (!platformReady()) return `${dirBack("سجّل خدمتك", "#home")}${empty("حسابك يحتاج موافقة الأدمن أولاً.")}`;
  const existing = id && id !== "new-complex" ? dirState.items.find((i) => i.id === id && dirIsMine(i)) : null;
  if (id && id !== "new-complex" && !existing) return empty("الحساب غير موجود أو ما تگدر تعدّله.");
  const p = existing || { section: id === "new-complex" ? "complex" : "crafts", categories: [] };
  const lat = Number(p.lat) || 32.616, lon = Number(p.lon) || 44.024;
  return `${dirBack(existing ? "تعديل بيانات الحساب" : "سجّل خدمتك", existing ? "#pro/" + existing.id : "#home")}<form id="pro-form" class="panel form-grid" data-id="${existing ? esc(existing.id) : ""}"><div class="full"><b class="field-title">القسم</b><div class="chip-choices">${Object.entries(DIR_SECTIONS).map(([k, s]) => `<label><input type="radio" name="section" value="${k}" ${p.section === k ? "checked" : ""} ${existing ? "disabled" : ""}><span>${icon(s.icon)} ${esc(s.title)}</span></label>`).join("")}</div></div><div class="full"><b class="field-title">الصنف (تگدر تختار أكثر من واحد)</b><div id="pro-cats">${dirCatsMarkup(p.section, p.categories || [])}</div></div>${formField("name", "الاسم أو اسم المكتب/المحل/المجمع", p.name, "text", 'required maxlength="80"')}${formField("phone", "رقم الموبايل", p.phone || platformState.profile?.phone || "", "tel", 'required pattern="[+0-9 ()-]{7,25}" placeholder="07xxxxxxxxx"')}${formField("whatsapp", "رقم الواتساب (اختياري)", p.whatsapp, "tel", 'pattern="[+0-9 ()-]{7,25}"')}<label>المحافظة<select name="governorate" required><option value="">اختار</option>${provinceOptions(p.governorate || "")}</select></label>${formField("district", "المنطقة أو الحي", p.district, "text", 'maxlength="80"')}<label class="dir-years ${p.section === "complex" ? "hidden" : ""}">سنوات الخبرة (اختياري)<input name="years" type="number" min="0" max="70" value="${esc(p.years)}"></label><label class="dir-total ${p.section === "complex" ? "" : "hidden"}">عدد بيوت المجمع الكلي<input name="totalUnits" type="number" min="1" max="100000" value="${esc(p.totalUnits)}"></label><label class="full">نبذة عن شغلك أو سيرتك الذاتية أو عن المجمع<textarea name="about" maxlength="3000">${esc(p.about)}</textarea></label><input type="hidden" name="lat" value="${lat}"><input type="hidden" name="lon" value="${lon}"><div class="full"><b class="field-title">${icon("pin", "gold")} موقعك على الخريطة</b><p class="muted">اضغط على الخريطة على مكانك، حتى الناس القريبين منك يلگوك.</p>${mapBox("dir-picker", "picker-map")}</div><label class="full upload-label">${icon("image", "gold")} صور ${existing ? "جديدة (تبدّل الصور الحالية)" : "شغلك أو محلك أو مجمعك"} (لحد ١٠ صور)<input type="file" name="dirPhotos" accept="image/jpeg,image/png,image/webp" multiple><span class="upload-prompt">${icon("plus")} أضف صور</span></label><div id="dir-uploads" class="upload-preview full"></div><p class="note full">يطلع حسابك للناس بعد موافقة الإدارة.</p><button class="full">${icon("send")} أرسل للمراجعة</button></form>`;
}
function mountDirPicker() {
  const form = document.getElementById("pro-form");
  if (!form) return;
  const map = createMap("dir-picker", []);
  if (!map) return;
  const point = [Number(form.elements.lat.value), Number(form.elements.lon.value)];
  map.setView(point, 13);
  const marker = L.circleMarker(point, { radius: 10, color: "#fff", fillColor: "#b78154", fillOpacity: 1 }).addTo(map);
  map.on("click", (e) => {
    form.elements.lat.value = e.latlng.lat.toFixed(6);
    form.elements.lon.value = e.latlng.lng.toFixed(6);
    marker.setLatLng(e.latlng);
  });
}
async function submitDirForm(form) {
  const existing = form.dataset.id ? dirState.items.find((i) => i.id === form.dataset.id) : null;
  const section = existing?.section || form.elements.section.value;
  if (!DIR_SECTIONS[section]) throw new Error("اختار القسم.");
  const categories = [...form.querySelectorAll("input[name=cats]:checked")].map((i) => i.value);
  if (DIR_SECTIONS[section].cats.length && !categories.length) throw new Error("اختار صنف واحد على الأقل.");
  const files = [...form.elements.dirPhotos.files];
  if (!existing && !files.length) throw new Error("أضف صورة وحدة على الأقل.");
  const f = form.elements;
  const proposal = {
    section, categories,
    name: f.name.value.trim(), phone: f.phone.value.trim(), whatsapp: f.whatsapp.value.trim(),
    governorate: f.governorate.value, district: f.district.value.trim(),
    years: section === "complex" ? 0 : Number(f.years.value) || 0,
    totalUnits: section === "complex" ? Number(f.totalUnits.value) || 0 : 0,
    about: f.about.value.trim(), lat: Number(f.lat.value), lon: Number(f.lon.value),
  };
  if (section === "complex" && !proposal.totalUnits) throw new Error("اكتب عدد بيوت المجمع.");
  if (!validCoordinates(proposal.lat, proposal.lon)) throw new Error("حدد موقعك على الخريطة.");
  proposal.mediaPaths = files.length ? await uploadMedia(await images(files, 10)) : existing.mediaPaths || [];
  if (!proposal.mediaPaths.length) throw new Error("أضف صورة وحدة على الأقل.");
  await platformCall("pro_submit", {
    pro: existing?.id || null,
    expected_revision: existing?.cloudRevision ?? null,
    proposal,
  });
  await loadDirectoryAccount();
}

/* لوحة إعلاناتي: طلبات الدليل */
function dirManageSection() {
  if (!listingUser) return "";
  const statuses = { pending: "بانتظار الموافقة", approved: "تمت الموافقة", rejected: "مرفوض" };
  const rows = dirState.requests
    .filter((r) => !listingAdmin || r.status === "pending" || dirState.mine.includes(r.published_id))
    .map((r) => {
      const d = r.details || {};
      const s = DIR_SECTIONS[d.section];
      return `<article class="panel"><h3>${esc(d.name)}</h3><p>${esc(s?.title || "")} • ${esc(dirCatLabels(d).join("، "))} • ${r.pro_id ? "طلب تعديل" : "تسجيل جديد"} • <b>${statuses[r.status] || ""}</b></p>${r.review_note ? `<p class="note">ملاحظة المراجعة: ${esc(r.review_note)}</p>` : ""}<details><summary>عرض التفاصيل</summary><p dir="ltr">${esc(d.phone)} ${d.whatsapp ? "• " + esc(d.whatsapp) : ""}</p><p>${esc(d.governorate)} • ${esc(d.district)}${d.section === "complex" ? ` • ${localNumber(d.totalUnits || 0)} بيت` : ""}</p><p class="pre-line">${esc(d.about)}</p><div class="upload-preview">${(d.photos || []).map((src) => `<div class="upload-item">${photo(src, d.name)}</div>`).join("")}</div></details>${r.published_id ? `<a class="text-link" href="#pro/${esc(r.published_id)}">الحساب المنشور</a>` : ""}${listingAdmin && r.status === "pending" ? `<div class="wizard-actions"><button data-dir-review="${esc(r.id)}" data-approve="yes">موافقة ونشر</button><button class="danger" data-dir-review="${esc(r.id)}">رفض</button></div>` : ""}</article>`;
    });
  const mine = dirState.items.filter((i) => dirState.mine.includes(i.id));
  return `<h2>${listingAdmin ? "طلبات دليل الخدمات والمجمعات" : "خدماتي ومجمعاتي"}</h2>${dirState.accountError ? `<p class="note">${esc(dirState.accountError)}</p>` : ""}${rows.join("") || empty(listingAdmin ? "ماكو طلبات بانتظار المراجعة." : "ماكو طلبات بعد.")}${mine.length ? `<div class="pro-list">${mine.map((i) => i.section === "complex" ? complexCard(i) : dirCard(i)).join("")}</div>` : ""}<div class="actions"><a class="button" href="#pro-join">${icon("user")} سجّل خدمتك</a><a class="button secondary" href="#pro-join/new-complex">${icon("buildings")} سجّل مجمع سكني</a></div>`;
}

/* الخريطة */
const DIR_MAP_LAYERS = [
  ["", "الكل", "list"], ["sale", "للبيع", "home"], ["rent", "للإيجار", "key"],
  ["complex", "المجمعات", "buildings"], ["crafts", "الأسطوات", "tools"],
  ["engineering", "مهندسون ومقاولون", "compass"], ["materials", "مواد البناء", "layers"],
];
mapFilters.layer = "";
mapFilters.cats = [];
function dirMapControls() {
  const sub = DIR_SECTIONS[mapFilters.layer]?.cats || [];
  return `<div class="chip-row map-layers">${DIR_MAP_LAYERS.map(([v, t, ic]) => `<button class="chip ${mapFilters.layer === v ? "selected" : ""}" data-map-layer="${v}">${icon(ic)} ${t}</button>`).join("")}</div>${sub.length ? `<div class="chip-row map-cats"><button class="chip small ${!mapFilters.cats.length ? "selected" : ""}" data-map-cat="">الكل</button>${sub.map(([k, label]) => `<button class="chip small ${mapFilters.cats.includes(k) ? "selected" : ""}" data-map-cat="${k}">${esc(label)}</button>`).join("")}</div>` : ""}`;
}
function dirMapLegend() {
  return `<div class="map-legend"><span><i class="dot-sale"></i>للبيع</span><span><i class="dot-rent"></i>للإيجار</span><span><i class="dot-purple"></i>مجمعات</span><span><i class="dot-blue"></i>أسطوات</span><span><i class="dot-green"></i>مهندسون ومقاولون</span><span><i class="dot-brown"></i>مواد البناء</span></div>`;
}
function dirMapItems() {
  const layer = mapFilters.layer;
  if (layer === "sale" || layer === "rent") return [];
  return dirState.items.filter((i) =>
    (!layer || i.section === layer) &&
    (!mapFilters.cats.length || (i.categories || []).some((c) => mapFilters.cats.includes(c))) &&
    (!mapFilters.city || provinceKey(i.governorate || "") === provinceKey(mapFilters.city)) &&
    validCoordinates(i.lat, i.lon) &&
    (!nearbyState.point || distanceKm(nearbyState.point, { lat: Number(i.lat), lon: Number(i.lon) }) <= nearbyState.radius));
}
function dirPinLabel(item) {
  if (item.section === "complex") return item.name.slice(0, 18);
  return (dirCatLabels(item)[0] || "").replace(/^أسطة /, "").replace(/^مهندس /, "م. ").slice(0, 14);
}
function addDirMarkers(map, onSelect) {
  const items = dirMapItems();
  items.forEach((item) => {
    const s = DIR_SECTIONS[item.section];
    const marker = L.marker([Number(item.lat), Number(item.lon)], {
      icon: L.divIcon({
        className: "property-marker",
        html: `<span class="dir-pin dir-${s.color}">${icon(s.icon)}${esc(dirPinLabel(item))}</span>`,
        iconSize: [120, 36], iconAnchor: [60, 44],
      }),
    }).addTo(map);
    marker.on("click", () => onSelect(item));
  });
  return items;
}
function mapPopupHtml(entry) {
  if (!entry) return "";
  const close = `<button class="icon-button map-popup-close" data-map-popup-close aria-label="إغلاق">${icon("close")}</button>`;
  if (entry.kind === "property") {
    const p = entry.item;
    const dir = dirDirections(p);
    return `<div class="map-popup-card">${close}<a href="#property/${esc(p.id)}">${photo(p.photos?.[0] || "icon.svg", p.title)}</a><div><div class="popup-price">${shortPrice(p.price, p.type)}</div><h3>${esc(p.title)}</h3><p>${localNumber(p.area)} م² • ${localNumber(p.rooms)} غرف • ${localNumber(p.baths)} حمامات</p><p>${icon("pin", "gold")} ${esc(p.city)} • ${esc(p.district)}${p.distance != null ? ` • يبعد ${p.distance.toFixed(1)} كم` : ""}</p><div class="pro-actions"><a class="button" href="#property/${esc(p.id)}">عرض التفاصيل</a>${dir ? `<a class="button secondary" href="${esc(dir)}" target="_blank" rel="noopener">${icon("map")} الاتجاهات</a>` : ""}</div></div></div>`;
  }
  const i = entry.item;
  const link = i.section === "complex" ? "#complex/" + i.id : "#pro/" + i.id;
  const extra = i.section === "complex"
    ? (() => { const st = complexStats(i); return `<p>${localNumber(st.sale)} بيت للبيع • ${localNumber(st.rent)} للإيجار${st.min ? ` • من ${shortPrice(st.min)}` : ""}</p>`; })()
    : `<p>${esc(dirCatLabels(i).join(" • "))}${Number(i.years) > 0 ? ` • خبرة ${localNumber(i.years)} سنة` : ""}</p>`;
  const dist = nearbyState.point ? distanceKm(nearbyState.point, { lat: Number(i.lat), lon: Number(i.lon) }) : null;
  return `<div class="map-popup-card">${close}<a href="${esc(link)}">${photo(i.photos?.[0] || "icon.svg", i.name)}</a><div><h3>${esc(i.name)}</h3>${extra}<p>${icon("pin", "gold")} ${esc(i.governorate)}${dist !== null ? ` • يبعد ${dist.toFixed(1)} كم` : ""}</p><div class="pro-actions"><a class="button" href="tel:${esc(dirPhone(i.phone))}">${icon("phone")} اتصال</a><a class="button secondary" href="${esc(link)}">التفاصيل</a></div></div></div>`;
}
function showMapPopup(entry) {
  const box = document.getElementById("map-popup");
  if (box) box.innerHTML = mapPopupHtml(entry);
}

/* الأحداث */
document.addEventListener("click", async (event) => {
  const el = event.target.closest("button, a");
  if (!el) return;
  if (el.matches("a[data-map-layer-link]")) {
    mapFilters.layer = el.dataset.mapLayerLink;
    mapFilters.type = "";
    mapFilters.cats = el.dataset.mapCatLink ? [el.dataset.mapCatLink] : [];
    return;
  }
  if (el.tagName !== "BUTTON") return;
  const d = el.dataset;
  if (el.hasAttribute("data-map-layer")) {
    mapFilters.layer = d.mapLayer;
    mapFilters.type = ["sale", "rent"].includes(d.mapLayer) ? d.mapLayer : "";
    mapFilters.cats = [];
    render();
  } else if (el.hasAttribute("data-map-cat")) {
    if (!d.mapCat) mapFilters.cats = [];
    else mapFilters.cats = mapFilters.cats.includes(d.mapCat)
      ? mapFilters.cats.filter((c) => c !== d.mapCat) : [...mapFilters.cats, d.mapCat];
    render();
  } else if (el.hasAttribute("data-map-popup-close")) {
    showMapPopup(null);
  } else if (el.hasAttribute("data-unit-filter")) {
    dirState.unitFilter = d.unitFilter;
    refreshListingView();
  } else if (d.unitAdd) {
    unitForm(d.unitAdd);
  } else if (d.unitEdit) {
    const u = dirState.units.find((x) => x.id === d.unitEdit);
    if (u) unitForm(u.complexId, u);
  } else if (d.unitMark || d.unitDelete || d.dirReview || d.dirStatus) {
    if (el.disabled) return;
    el.disabled = true;
    try {
      if (d.unitMark) {
        const u = dirState.units.find((x) => x.id === d.unitMark);
        const { id, complexId, updatedAt, ...details } = u;
        await platformCall("unit_save", { complex: complexId, id, details: { ...details, status: d.status } });
        await loadDirectory();
        toast("تم تحديث حالة البيت.");
      } else if (d.unitDelete) {
        if (!confirm("تريد تحذف هذا البيت من المجمع؟")) return;
        await platformCall("unit_delete", { id: d.unitDelete });
        await loadDirectory();
        toast("انحذف البيت.");
      } else if (d.dirReview) {
        const approve = d.approve === "yes";
        let reason = "";
        if (!approve) {
          reason = prompt("سبب الرفض:") || "";
          if (reason.trim().length < 3) throw new Error("اكتب سبب الرفض بثلاثة أحرف على الأقل.");
        }
        await platformCall("admin_pro_review", { id: d.dirReview, approve, reason });
        await Promise.all([loadDirectory(), loadDirectoryAccount()]);
        toast(approve ? "تمت الموافقة والنشر." : "انرفض الطلب.");
      } else if (d.dirStatus) {
        if (!confirm(d.status === "deleted" ? "تريد تحذف هذا الحساب نهائياً؟" : "تريد توقف هذا الحساب؟")) return;
        await platformCall("admin_pro_status", { id: d.dirStatus, status: d.status });
        await loadDirectory();
        toast("تم.");
        if (d.status === "deleted") location.hash = "#manage";
      }
      refreshListingView();
    } catch (error) {
      toast("تعذر إكمال العملية. " + (error?.message || ""));
    } finally {
      el.disabled = false;
    }
  }
});
document.addEventListener("change", async (event) => {
  const t = event.target;
  if (t.id === "dir-city") {
    dirState.city = t.value;
    render();
  } else if (t.name === "section" && t.closest("#pro-form")) {
    const form = t.closest("form");
    document.getElementById("pro-cats").innerHTML = dirCatsMarkup(t.value);
    form.querySelector(".dir-years").classList.toggle("hidden", t.value === "complex");
    form.querySelector(".dir-total").classList.toggle("hidden", t.value !== "complex");
  } else if (t.name === "dirPhotos") {
    try {
      const previews = await images([...t.files], 10);
      document.getElementById("dir-uploads").innerHTML = previews.map((src) => `<div class="upload-item">${photo(src, "صورة مختارة")}</div>`).join("");
    } catch (error) {
      t.value = "";
      document.getElementById("dir-uploads").innerHTML = "";
      toast(error.message);
    }
  }
});
document.addEventListener("submit", async (event) => {
  const form = event.target;
  if (form.id !== "pro-form" && form.id !== "unit-form") return;
  event.preventDefault();
  const button = form.querySelector("button:not([type=button])");
  if (button.disabled) return;
  button.disabled = true;
  try {
    if (form.id === "pro-form") {
      await submitDirForm(form);
      toast("انرسل طلبك للمراجعة. يبين للناس بعد الموافقة.");
      location.hash = "#manage";
    } else {
      const f = form.elements;
      const details = {
        type: f.type.value, price: Number(f.price.value), area: Number(f.area.value),
        rooms: Number(f.rooms.value), baths: Number(f.baths.value) || 0,
        block: f.block.value.trim(), number: f.number.value.trim(),
        status: f.status.value, note: f.note.value.trim(),
      };
      await platformCall("unit_save", { complex: form.dataset.complex, id: form.dataset.id || null, details });
      await loadDirectory();
      document.getElementById("dialog").close();
      document.getElementById("dialog-content").innerHTML = "";
      toast("انحفظ البيت.");
      refreshListingView();
    }
  } catch (error) {
    toast("تعذر الحفظ. " + (error?.message || ""));
  } finally {
    button.disabled = false;
  }
});
