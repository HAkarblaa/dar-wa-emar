/* Location remains in memory. Never uploaded or stored in the profile. */
const nearbyState = {
  point: null,
  radius: 10,
  manual: false,
  busy: false,
  status: "",
  generation: 0,
};
function validCoordinates(lat, lon) {
  return (
    lat !== null &&
    lon !== null &&
    lat !== "" &&
    lon !== "" &&
    Number.isFinite(Number(lat)) &&
    Number.isFinite(Number(lon)) &&
    Math.abs(Number(lat)) <= 90 &&
    Math.abs(Number(lon)) <= 180
  );
}
function distanceKm(a, b) {
  const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat),
    dLon = rad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return (
    6371 *
    2 *
    Math.atan2(Math.sqrt(Math.min(1, h)), Math.sqrt(Math.max(0, 1 - h)))
  );
}
function nearbyProperties(properties = allListings()) {
  const unique = [...new Map(properties.map((p) => [p.id, p])).values()];
  return unique
    .filter(
      (p) =>
        (!mapFilters.city || p.city === mapFilters.city) &&
        (!mapFilters.type || p.type === mapFilters.type) &&
        (!p.availability || p.availability === "available") &&
        validCoordinates(p.lat, p.lon),
    )
    .map((p) => ({
      ...p,
      distance: nearbyState.point
        ? distanceKm(nearbyState.point, {
            lat: Number(p.lat),
            lon: Number(p.lon),
          })
        : null,
    }))
    .filter((p) => p.distance === null || p.distance <= nearbyState.radius)
    .sort((a, b) => (nearbyState.point ? a.distance - b.distance : 0));
}
function nearbyControls() {
  return `<section class="nearby-controls panel"><div class="nearby-actions"><button id="nearby-locate" ${nearbyState.busy ? "disabled" : ""}>${icon("target")} ${nearbyState.busy ? "جارٍ تحديد موقعك…" : "العقارات القريبة مني"}</button><button id="nearby-manual" class="secondary">${nearbyState.manual ? "اضغط على موقعك بالخريطة" : "تحديد الموقع يدوياً"}</button></div><div class="nearby-settings"><label>نطاق البحث<select id="nearby-radius">${[1, 5, 10, 25, 50].map((n) => `<option value="${n}" ${n === nearbyState.radius ? "selected" : ""}>${n} كم</option>`).join("")}</select></label>${nearbyState.point ? '<button class="secondary" id="nearby-clear">إلغاء تحديد موقعي</button>' : ""}</div><p class="note" role="status">${esc(nearbyState.status || "اضغط «القريبة مني» للسماح بالموقع، أو حدد نقطة يدوياً. الموقع يبقى بهذه الجلسة ولا ينحفظ بحسابك.")}</p><p class="demo-footnote">المسافات بخط مستقيم تقريبية، وليست مسافة الطريق.</p></section>`;
}
function nearbyCard(item) {
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(Number(item.lat) + "," + Number(item.lon))}`;
  return `<section class="nearby-item">${item.distance !== null ? `<p class="nearby-distance">${icon("pin")} يبعد ${item.distance.toFixed(1)} كم عن النقطة المحددة</p>` : ""}${listingCard(item)}<a class="button secondary nearby-directions" href="${directions}" target="_blank" rel="noopener">${icon("map")} الاتجاهات إلى العقار</a></section>`;
}
function nearbyMapPage() {
  const cities = [
    ...new Set(
      allListings()
        .map((p) => p.city)
        .filter(Boolean),
    ),
  ];
  return `${head("العقارات على الخريطة")}${nearbyControls()}<div class="map-filters"><label class="location-select">${icon("pin")}<select id="map-city" aria-label="المحافظة"><option value="">كل المحافظات</option>${cities.map((c) => `<option ${mapFilters.city === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></label>${[
    ["sale", "للبيع"],
    ["rent", "للإيجار"],
    ["", "الكل"],
  ]
    .map(
      ([v, t]) =>
        `<button class="${mapFilters.type === v ? "selected" : ""}" data-map-type="${v}">${t}</button>`,
    )
    .join(
      "",
    )}</div><div class="search-map-shell">${mapBox("search-map")}<button id="locate-me" class="icon-button locate" aria-label="العقارات القريبة مني">${icon("target")}</button><a class="button map-list-button" href="#nearby">عرض قائمة الأقرب</a></div><div id="selected-property"></div><p class="demo-footnote">مواقع العقارات التجريبية توضيحية. الخرائط تحتاج الإنترنت.</p>`;
}
function nearbyListPage() {
  const properties = nearbyProperties();
  return `${head(nearbyState.point ? "أقرب العقارات إليك" : "قائمة العقارات")}${nearbyControls()}<div class="nearby-type-filters">${[
    ["sale", "للبيع"],
    ["rent", "للإيجار"],
    ["", "الكل"],
  ]
    .map(
      ([v, t]) =>
        `<button class="${mapFilters.type === v ? "selected" : ""}" data-nearby-type="${v}">${t}</button>`,
    )
    .join(
      "",
    )}<a class="button secondary" href="#map">عرض الخريطة</a></div><p>${nearbyState.point ? "مرتبة من الأقرب • " : ""}${properties.length} عقار ${mapFilters.city ? "في " + esc(mapFilters.city) : ""}</p><div class="property-list">${properties.map(nearbyCard).join("") || empty("ماكو عقارات ضمن هاي الخيارات. جرّب توسيع نطاق البحث أو غيّر المحافظة.")}</div>`;
}
function nearbyRefresh() {
  if (["#map", "#nearby"].includes(location.hash)) render();
}
function requestNearbyLocation() {
  if (nearbyState.busy) return;
  if (!navigator.geolocation) {
    nearbyState.status = "المتصفح ما يدعم الموقع. اختار موقعك يدوياً بالخريطة.";
    nearbyState.manual = true;
    location.hash = "#map";
    nearbyRefresh();
    return;
  }
  const generation = ++nearbyState.generation;
  nearbyState.busy = true;
  nearbyState.status = "وافق على إذن الموقع إذا طلبه المتصفح.";
  nearbyRefresh();
  navigator.geolocation.getCurrentPosition(
    (position) => {
      if (generation !== nearbyState.generation) return;
      nearbyState.busy = false;
      nearbyState.manual = false;
      nearbyState.point = {
        lat: position.coords.latitude,
        lon: position.coords.longitude,
      };
      mapFilters.city = "";
      nearbyState.status = `تم تحديد موقعك. البحث ضمن ${nearbyState.radius} كم، وتكدر تغيّر النطاق.`;
      nearbyRefresh();
    },
    (error) => {
      if (generation !== nearbyState.generation) return;
      nearbyState.busy = false;
      nearbyState.manual = true;
      nearbyState.status =
        error.code === 1
          ? "صلاحية الموقع مرفوضة. اضغط على موقعك بالخريطة حتى نعرض الأقرب."
          : "تعذر تحديد الموقع. اضغط على موقعك بالخريطة لتحديده يدوياً.";
      if (location.hash === "#nearby") location.hash = "#map";
      else nearbyRefresh();
    },
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
  );
}
function mountNearbyMap() {
  const properties = nearbyProperties();
  const map = createMap("search-map", properties, {
    select: (p) => {
      selectedMapId = p.id;
      renderNearbySelected();
    },
  });
  if (!map) return;
  if (nearbyState.point) {
    L.circleMarker([nearbyState.point.lat, nearbyState.point.lon], {
      radius: 9,
      color: "#fff",
      weight: 3,
      fillColor: "#073f3b",
      fillOpacity: 1,
    }).addTo(map);
    L.circle([nearbyState.point.lat, nearbyState.point.lon], {
      radius: nearbyState.radius * 1000,
      color: "#b78154",
      weight: 1,
      fillOpacity: 0.04,
    }).addTo(map);
    map.fitBounds(
      L.latLng(nearbyState.point.lat, nearbyState.point.lon).toBounds(
        nearbyState.radius * 2000,
      ),
      { maxZoom: 15 },
    );
  }
  if (!properties.some((p) => p.id === selectedMapId))
    selectedMapId = properties[0]?.id;
  renderNearbySelected();
  map.on("click", (event) => {
    if (!nearbyState.manual) return;
    nearbyState.point = { lat: event.latlng.lat, lon: event.latlng.lng };
    nearbyState.manual = false;
    nearbyState.busy = false;
    nearbyState.generation++;
    mapFilters.city = "";
    nearbyState.status = "تم تحديد النقطة يدوياً وترتيب النتائج حسب القرب.";
    nearbyRefresh();
  });
}
function renderNearbySelected() {
  const container = document.getElementById("selected-property");
  const item = nearbyProperties().find((p) => p.id === selectedMapId);
  if (container)
    container.innerHTML = item
      ? nearbyCard(item)
      : empty("ماكو عقارات ضمن النطاق. وسّع المسافة أو غيّر نوع العقار.");
}
document.addEventListener("click", (event) => {
  const b = event.target.closest("button");
  if (!b) return;
  if (["nearby-locate", "locate-me"].includes(b.id)) requestNearbyLocation();
  if (b.id === "nearby-manual") {
    nearbyState.manual = true;
    nearbyState.busy = false;
    nearbyState.generation++;
    nearbyState.status = "اضغط على موقعك بالخريطة لتحديد نقطة البحث.";
    if (location.hash !== "#map") location.hash = "#map";
    else nearbyRefresh();
  }
  if (b.id === "nearby-clear") {
    nearbyState.point = null;
    nearbyState.manual = false;
    nearbyState.busy = false;
    nearbyState.generation++;
    nearbyState.status = "تم إلغاء نقطة البحث.";
    nearbyRefresh();
  }
  if (b.hasAttribute("data-nearby-type")) {
    mapFilters.type = b.dataset.nearbyType;
    nearbyRefresh();
  }
});
document.addEventListener("change", (event) => {
  if (event.target.id === "nearby-radius") {
    nearbyState.radius = Number(event.target.value);
    nearbyState.status = `نطاق البحث ${nearbyState.radius} كم.`;
    nearbyRefresh();
  }
});
