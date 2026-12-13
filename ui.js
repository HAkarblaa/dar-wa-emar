"use strict";

// Shared line icons keep the same visual language across every screen.
const ICONS = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-8H9v8H4a1 1 0 0 1-1-1Z"/>',
  search: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
  key: '<circle cx="15.5" cy="8.5" r="5.5"/><path d="m11.5 12.5-9 9H7v-4h4v-4"/>',
  plus: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 7v10M7 12h10"/>',
  heart:
    '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 10h18c0-2-3-3-3-10M10 22h4"/>',
  menu: '<path d="M3 5h18M3 12h18M3 19h18"/>',
  user: '<circle cx="12" cy="7" r="4"/><path d="M4 22v-3a8 8 0 0 1 16 0v3Z"/>',
  buildings:
    '<path d="M4 21V8h7v13M11 21V3h8v18M7 12v1m0 3v1m8-10v1m0 3v1m0 3v1M2 21h20"/>',
  crane:
    '<path d="M7 22V2m0 0L2 7h20L13 2Zm0 0 6 5M4 22h6M5 12h4m-4 4h4m-4 4h4M19 7v8m-2 0h4v5h-4ZM7 7v3"/>',
  bed: '<path d="M3 17V7m18 10V7M3 12h18v7H3Zm2-6h6v6H5Zm8 0h6v6h-6M3 19v3m18-3v3"/>',
  bath: '<path d="M2 12h20v3a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5Zm3 0V5a3 3 0 0 1 6 0m-3 0h5M5 20v2m14-2v2"/>',
  area: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M4 4l6 6m10 10-6-6"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7Zm-10 10 10 5 10-5M2 17l10 5 10-5"/>',
  filter:
    '<path d="M3 6h6m4 0h8M3 12h10m4 0h4M3 18h3m4 0h11"/><circle cx="11" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="17" rx="3"/><path d="M7 2v6m10-6v6M3 11h18m-14 4h2m4 0h2m-8 4h2"/>',
  phone:
    '<path d="m5 2 4 5-3 3c2 4 4 6 8 8l3-3 5 4c-1 4-5 5-9 3C7 19 3 15 1 9 0 5 2 2 5 2Z"/>',
  share:
    '<circle cx="5" cy="12" r="3"/><circle cx="19" cy="4" r="3"/><circle cx="19" cy="20" r="3"/><path d="m8 10 8-5M8 14l8 5"/>',
  sofa: '<path d="M6 10V6a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v4M3 9a3 3 0 0 1 3 3v3h12v-3a3 3 0 0 1 6 0v7H0v-7a3 3 0 0 1 3-3ZM4 19v3m16-3v3"/>',
  check: '<path d="m5 12 4 4L20 5"/>',
  paint:
    '<rect x="2" y="2" width="15" height="7" rx="2"/><path d="M17 5h4v8H9v3m-2 0h4v7H7Z"/>',
  brick: '<path d="M2 15h20v7H2ZM2 8h14v7H2Zm0-7h8v7H2Zm7 14v7m7-7v7M9 8v7"/>',
  compass:
    '<circle cx="12" cy="4" r="2"/><path d="M12 6 3 22m9-16 9 16M6 16h12M7 12h10"/>',
  tools:
    '<path d="m3 3 5 5m0-5L3 8m5 0 13 13M20 2a6 6 0 0 0-7 7L2 20l2 2L15 11a6 6 0 0 0 7-7l-4 4-2-2Z"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Zm0 0L11 13"/>',
  image:
    '<rect x="2" y="3" width="20" height="18" rx="2"/><circle cx="8" cy="9" r="2"/><path d="m2 17 6-4 4 3 5-6 5 6"/>',
  edit: '<path d="m16 2 6 6-13 13-7 1 1-7Zm-1 3 6 6"/>',
  coins:
    '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v5c0 4 18 4 18 0V5M3 10v5c0 4 18 4 18 0v-5M3 15v4c0 4 18 4 18 0v-4"/>',
  map: '<path d="m2 5 6-3 8 3 6-3v17l-6 3-8-3-6 3Zm6-3v17m8-14v17"/>',
  target:
    '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/>',
  list: '<path d="M8 5h14M8 12h14M8 19h14M2 5h1m-1 7h1m-1 7h1"/>',
  close: '<path d="m5 5 14 14M5 19 19 5"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  settings:
    '<path d="m9 2 1 3h4l1-3 4 2-1 3 2 3h3v4h-3l-2 3 1 3-4 2-1-3h-4l-1 3-4-2 1-3-2-3H1v-4h3l2-3-1-3Z"/><circle cx="12" cy="12" r="3"/>',
};
function icon(name, className = "") {
  return `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.home}</svg>`;
}
function brandMark() {
  return '<svg class="brand-mark" viewBox="0 0 80 82" fill="none" stroke="currentColor" stroke-width="5"><path d="M5 74V30L35 6l30 24v44M23 74V39l13-10v45M49 74V44l17-11 10 9v32M2 78h76"/></svg>';
}
const localNumber = (value) => new Intl.NumberFormat("ar-IQ").format(value);
function shortPrice(value, type = "") {
  const amount = Number(value);
  const label =
    amount >= 1000000
      ? `${localNumber(amount / 1000000)} مليون`
      : `${localNumber(amount / 1000)} ألف`;
  return label + (type === "rent" ? " د.ع / شهر" : " د.ع");
}
const serviceNames = ["بناء من الصفر", "ترميم", "تشطيبات", "تصميم معماري"];
const serviceIcons = ["crane", "brick", "paint", "compass"];
let currentMaps = [];
let selectedMapId = null;
const governorates = ["بغداد","البصرة","نينوى","أربيل","السليمانية","دهوك","كركوك","الأنبار","صلاح الدين","ديالى","واسط","بابل","كربلاء","النجف","القادسية","المثنى","ذي قار","ميسان","حلبجة"];
const mapFilters = { city: "", type: "" };

function provinceKey(name) {
  return name.trim().replace(/[إأآ]/g, "ا").replace(/ـ/g, "").replace(/\s+/g, " ");
}

function provinceOptions(selected = "", extras = []) {
  const chosen = provinceKey(selected);
  const unique = new Map();
  for (const name of [...governorates, ...extras]) {
    if (typeof name !== "string" || !name.trim()) continue;
    const key = provinceKey(name);
    if (!unique.has(key)) unique.set(key, name.trim());
  }
  return [...unique].map(([key, name]) =>
    `<option value="${esc(name)}" ${key === chosen ? "selected" : ""}>${esc(name)}</option>`,
  ).join("");
}

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("home-city").insertAdjacentHTML("beforeend", provinceOptions());
});
function disposeMaps() {
  currentMaps.forEach((map) => map.remove());
  currentMaps = [];
}
function mapBox(id, extra = "") {
  return `<div class="map-wrapper ${extra}"><div id="${id}" class="real-map" role="region" aria-label="خريطة تفاعلية للعقارات"></div><div class="map-error hidden" id="${id}-error">تعذر تحميل خلفية الخريطة. تحقق من الإنترنت. علامات العقارات تبقى قابلة للضغط.</div></div>`;
}
function createMap(id, properties, options = {}) {
  const container = document.getElementById(id);
  if (!container) return null;
  if (!window.L) {
    container.innerHTML =
      '<p class="note">تعذر تحميل مكتبة الخرائط. أعد تحميل الصفحة بعد التأكد من اكتمال رفع مجلد vendor.</p>';
    return null;
  }
  const map = L.map(container, {
    zoomControl: false,
    scrollWheelZoom: false,
  }).setView([32.616, 44.024], 13);
  currentMaps.push(map);
  L.control.zoom({ position: "bottomleft" }).addTo(map);
  const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
  }).addTo(map);
  tiles.on("tileerror", () =>
    document.getElementById(id + "-error")?.classList.remove("hidden"),
  );
  tiles.on("tileload", () =>
    document.getElementById(id + "-error")?.classList.add("hidden"),
  );
  properties.forEach((p) => {
    const html = `<span class="price-pin ${p.type === "rent" ? "rent-pin" : ""}">${icon(p.type === "rent" ? "key" : "home")}${shortPrice(p.price).replace(" د.ع", "")}</span>`;
    const marker = L.marker([p.lat, p.lon], {
      icon: L.divIcon({
        className: "property-marker",
        html,
        iconSize: [132, 40],
        iconAnchor: [66, 48],
      }),
    }).addTo(map);
    marker.on("click", () => {
      if (options.select) options.select(p);
      else
        marker
          .bindPopup(
            `<a class="map-popup" href="#property/${esc(p.id)}">${esc(p.title)}<br><b>${shortPrice(p.price, p.type)}</b><br>عرض التفاصيل</a>`,
          )
          .openPopup();
    });
  });
  if (properties.length === 1)
    map.setView([properties[0].lat, properties[0].lon], 15);
  else if (properties.length)
    map.fitBounds(
      properties.map((p) => [p.lat, p.lon]),
      { padding: [75, 65], maxZoom: 14 },
    );
  requestAnimationFrame(() => map.invalidateSize());
  return map;
}
function mountPropertyMap(p) {
  createMap("property-map", [p]);
}
function filteredMapProperties() {
  return allListings().filter(
    (p) =>
      (!mapFilters.city || provinceKey(p.city) === provinceKey(mapFilters.city)) &&
      (!mapFilters.type || p.type === mapFilters.type),
  );
}
function mountSearchMap() {
  const properties = filteredMapProperties();
  if (!properties.some((p) => p.id === selectedMapId))
    selectedMapId = properties[0]?.id;
  const map = createMap("search-map", properties, {
    select: (p) => {
      selectedMapId = p.id;
      renderMapCard();
    },
  });
  renderMapCard();
  const locate = document.getElementById("locate-me");
  if (locate)
    locate.onclick = () => {
      if (!navigator.geolocation) return toast("المتصفح لا يدعم تحديد الموقع");
      navigator.geolocation.getCurrentPosition(
        (position) => {
          if (!map) return;
          const point = [position.coords.latitude, position.coords.longitude];
          L.circleMarker(point, {
            radius: 9,
            color: "#fff",
            fillColor: "#145b55",
            fillOpacity: 1,
          }).addTo(map);
          map.setView(point, 14);
        },
        () => toast("تعذر تحديد موقعك. يمكنك تحريك الخريطة يدوياً."),
        { timeout: 10000 },
      );
    };
}
function renderMapCard() {
  const p = allListings().find((p) => p.id === selectedMapId);
  const container = document.getElementById("selected-property");
  if (container)
    container.innerHTML = p
      ? listingCard(p)
      : empty("ماكو عقارات بهذي الخيارات");
}
function previewUploads(input, previews) {
  const container = document.getElementById("uploads");
  if (!container) return;
  container.innerHTML = previews
    .map(
      (src, index) =>
        `<div class="upload-item">${photo(src, "صورة مختارة")}<button type="button" data-remove-upload="${index}" aria-label="حذف الصورة">${icon("close")}</button></div>`,
    )
    .join("");
}
function openMenu() {
  const drawer = document.getElementById("drawer");
  drawer.hidden = false;
  drawer.querySelector("button").focus();
}
function closeMenu() {
  document.getElementById("drawer").hidden = true;
}
