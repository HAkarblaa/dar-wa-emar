"use strict";

let wizardMap = null;
function mountWizard() {
  wizardMap = null;
  const form = document.getElementById("listing-form");
  if (!form) return;
  document.getElementById("wizard-next").onclick = async () => {
    const current = Number(form.dataset.step);
    const panel = form.querySelector(`[data-step-panel="${current}"]`);
    for (const control of panel.querySelectorAll("input,select,textarea")) {
      if (!control.reportValidity()) return;
    }
    if (
      current === 0 &&
      !form.elements.photos.files.length &&
      !JSON.parse(form.dataset.keepPhotos).length
    ) {
      toast("أضف صورة واحدة على الأقل للعقار");
      return;
    }
    if (current === 1) {
      try {
        const photos = await images([...form.elements.photos.files]);
        const f = new FormData(form);
        const preview = {
          id: form.dataset.id || "preview",
          title: f.get("title"),
          city: f.get("city"),
          district: f.get("district"),
          price: Number(f.get("price")),
          area: Number(f.get("area")),
          rooms: Number(f.get("rooms")),
          baths: Number(f.get("baths")),
          floors: Number(f.get("floors")),
          type: f.get("type"),
          furnished: f.has("furnished"),
          photos: photos.length ? photos : JSON.parse(form.dataset.keepPhotos),
        };
        const target = document.getElementById("ad-review");
        target.innerHTML = listingCard(preview);
        target
          .querySelectorAll("button,.button")
          .forEach((node) => node.remove());
        target
          .querySelectorAll("a")
          .forEach((node) => node.removeAttribute("href"));
      } catch (error) {
        toast(error.message);
        return;
      }
    }
    showWizardStep(current + 1);
  };
  document.getElementById("wizard-back").onclick = () =>
    showWizardStep(Number(form.dataset.step) - 1);
}
function showWizardStep(step) {
  const form = document.getElementById("listing-form");
  form.dataset.step = String(step);
  form
    .querySelectorAll("[data-step-panel]")
    .forEach((panel) =>
      panel.classList.toggle(
        "hidden",
        Number(panel.dataset.stepPanel) !== step,
      ),
    );
  document
    .querySelectorAll("[data-step-label]")
    .forEach((label) =>
      label.classList.toggle("active", Number(label.dataset.stepLabel) <= step),
    );
  document.getElementById("wizard-back").classList.toggle("hidden", step === 0);
  document.getElementById("wizard-next").classList.toggle("hidden", step === 2);
  document.getElementById("wizard-next").innerHTML =
    step === 1 ? icon("image") + " معاينة الإعلان" : "التالي";
  document
    .getElementById("wizard-publish")
    .classList.toggle("hidden", step !== 2);
  if (step === 1) {
    if (!wizardMap) {
      const p = {
        lat: Number(form.elements.lat.value),
        lon: Number(form.elements.lon.value),
        price: Number(form.elements.price.value),
        type: form.elements.type.value,
      };
      wizardMap = createMap("picker-map", [p]);
      if (wizardMap) {
        const selection = L.circleMarker([p.lat, p.lon], {
          radius: 10,
          color: "#fff",
          fillColor: "#b78154",
          fillOpacity: 1,
        }).addTo(wizardMap);
        wizardMap.on("click", (event) => {
          form.elements.lat.value = event.latlng.lat.toFixed(6);
          form.elements.lon.value = event.latlng.lng.toFixed(6);
          selection.setLatLng(event.latlng);
        });
      }
    }
    requestAnimationFrame(() => wizardMap?.invalidateSize());
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.addEventListener("click", async (event) => {
  const button = event.target.closest("button,a");
  if (!button) return;
  if (button.id === "menu-open") openMenu();
  if (button.id === "menu-close") closeMenu();
  if (button.id === "notifications") {
    modal(
      "<h2>" +
        icon("bell", "gold") +
        ' الإشعارات</h2><p>ماكو إشعارات جديدة حالياً. تابع طلباتك من حسابي.</p><a class="button" href="#account" id="notification-account">حسابي وطلباتي</a>',
    );
    document.getElementById("notification-account").onclick = () =>
      document.getElementById("dialog").close();
  }
  if (button.id === "show-filters") {
    const form = document.getElementById("filters");
    form.classList.toggle("compact");
    form.querySelector('input[name="q"]').focus();
  }
  if (button.hasAttribute("data-furnished")) {
    const form = document.getElementById("filters");
    form.elements.extra.value = button.dataset.furnished;
    form
      .querySelectorAll("[data-furnished]")
      .forEach((node) => node.classList.toggle("selected", node === button));
    filterListings("rent");
  }
  if (button.hasAttribute("data-map-type")) {
    mapFilters.type = button.dataset.mapType;
    render();
  }
  if (button.dataset.enlarge)
    modal(
      photo(button.dataset.enlarge, "صورة المشروع", 'class="enlarged-image"'),
    );
  if (button.hasAttribute("data-clear-upload")) {
    const input = button.closest("form").elements.photos;
    input.value = "";
    document.getElementById("uploads").innerHTML = "";
  }
  if (button.hasAttribute("data-remove-upload")) {
    const input = button.closest("form").elements.photos;
    const files = new DataTransfer();
    [...input.files]
      .filter((file, i) => i !== Number(button.dataset.removeUpload))
      .forEach((file) => files.items.add(file));
    input.files = files.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }
  if (button.hasAttribute("data-remove-existing")) {
    const form = button.closest("form");
    const photos = JSON.parse(form.dataset.keepPhotos);
    photos.splice(Number(button.dataset.removeExisting), 1);
    form.dataset.keepPhotos = JSON.stringify(photos);
    document.getElementById("uploads").innerHTML = photos
      .map(
        (src, i) =>
          `<div class="upload-item">${photo(src, "الصورة الحالية")}<button type="button" data-remove-existing="${i}" aria-label="حذف الصورة">${icon("close")}</button></div>`,
      )
      .join("");
  }
});
document.addEventListener("change", (event) => {
  if (event.target.id === "map-city") {
    mapFilters.city = event.target.value;
    render();
  }
  if (event.target.id === "home-city") {
    location.hash = "sale?city=" + encodeURIComponent(event.target.value);
  }
});
document.addEventListener("input", (event) => {
  if (event.target.id === "comparison-range") {
    const percentage = Number(event.target.value);
    document.getElementById("comparison-before").style.clipPath =
      `inset(0 0 0 ${percentage}%)`;
    document.getElementById("comparison-handle").style.left = percentage + "%";
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeMenu();
});
document.getElementById("drawer").addEventListener("click", (event) => {
  if (event.target.id === "drawer") closeMenu();
});

// Existing user records keep their identifiers and data. Only untouched demo records are refreshed.
async function migrateReferenceDemo() {
  if (state.referenceDesign === 2) return;
  const fresh = defaults();
  await change((next) => {
    next.listings = next.listings.map((p) =>
      p.demo ? fresh.listings.find((sample) => sample.id === p.id) || p : p,
    );
    next.projects = next.projects.map((p) =>
      p.demo ? fresh.projects.find((sample) => sample.id === p.id) || p : p,
    );
    next.referenceDesign = 2;
  });
}
start();
